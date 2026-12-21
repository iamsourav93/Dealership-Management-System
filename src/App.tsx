/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountsView } from './components/AccountsView';
import { BusinessInsightsView } from './components/BusinessInsightsView';
import { DailyEntryView } from './components/DailyEntryView';
import { DisplaySlabAdjustmentView } from './components/DisplaySlabAdjustmentView';
import { DueProprietorsView } from './components/DueProprietorsView';
import { FullLedgerView } from './components/FullLedgerView';
import { ModalsAndToasts, PendingImportState } from './components/Modals';
import { MonthlyIncentiveView } from './components/MonthlyIncentiveView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { OverviewView } from './components/OverviewView';
import { ProprietorDetailView } from './components/ProprietorDetailView';
import { Sidebar } from './components/Sidebar';
import { TrashView } from './components/TrashView';
import {
  AppMode,
  CashCheckEntry,
  DisplaySlabRow,
  FinancialStatementStore,
  IncentiveRow,
  InvestorFundEntry,
  LedgerRow,
  MonthlyStatementInputs,
  MonthlyTarget,
  Proprietor,
  ToastItem,
  TrashItem,
  ViewName,
} from './types/ledger';
import {
  BACKUP_REMINDER_KEY,
  BS_EXTRAS_KEY,
  CASH_CHECK_STORAGE_KEY,
  createTrashItem,
  DARK_MODE_KEY,
  DISPLAY_SLAB_STORAGE_KEY,
  downloadJsonFile,
  fmtMoney,
  formatIncentiveMonth,
  getAppMode,
  getLocalDateKey,
  getOverdueProprietorCount,
  getProprietorEffectiveTags,
  getProprietorSummary,
  getTodayDisplayDate,
  INCENTIVE_STORAGE_KEY,
  INSIGHTS_LASTGEN_KEY,
  INVESTOR_FUND_KEY,
  isFridayMandatoryBackupPending,
  loadCashChecks,
  loadDisplaySlabData,
  loadFinancialStatementStore,
  loadIncentiveData,
  loadInvestorFunds,
  loadLedgerData,
  loadMonthlyTargets,
  loadOpeningCash,
  loadOpeningStock,
  loadProprietorsData,
  loadTrashData,
  MONTHLY_TARGET_KEY,
  normalizeProprietorCustomTags,
  OPENING_CASH_KEY,
  OPENING_STOCK_KEY,
  PROPRIETOR_STORAGE_KEY,
  purgeExpiredTrash,
  recalcAll,
  sortRowsChronologically,
  STORAGE_KEY,
  TRASH_STORAGE_KEY,
} from './utils/ledger';

export default function App() {
  const appMode: AppMode = useMemo(() => getAppMode(), []);
  const [activeView, setActiveView] = useState<ViewName>('dashboard');
  const [selectedProprietorIndex, setSelectedProprietorIndex] = useState<number | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const dark = localStorage.getItem(DARK_MODE_KEY) === '1';
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('dark-mode', dark);
    }
    return dark;
  });

  const [rows, setRows] = useState<LedgerRow[]>(() => loadLedgerData());
  const [proprietors, setProprietors] = useState<Proprietor[]>(() => loadProprietorsData());
  const [incentiveRows, setIncentiveRows] = useState<IncentiveRow[]>(() => loadIncentiveData());
  const [displaySlabRows, setDisplaySlabRows] = useState<DisplaySlabRow[]>(() =>
    loadDisplaySlabData()
  );
  const [openingCash, setOpeningCash] = useState<number>(() => loadOpeningCash());
  const [openingStock, setOpeningStock] = useState<number>(() => loadOpeningStock());
  const [investorFunds, setInvestorFunds] = useState<InvestorFundEntry[]>(() =>
    loadInvestorFunds()
  );
  const [trashItems, setTrashItems] = useState<TrashItem[]>(() => loadTrashData());
  const [cashChecks, setCashChecks] = useState<CashCheckEntry[]>(() => loadCashChecks());
  const [monthlyTargets, setMonthlyTargets] = useState<Record<string, MonthlyTarget>>(() =>
    loadMonthlyTargets()
  );
  const [statementStore, setStatementStore] = useState<FinancialStatementStore>(() =>
    loadFinancialStatementStore()
  );
  const [lastFullBackup, setLastFullBackup] = useState<string | null>(() =>
    localStorage.getItem(BACKUP_REMINDER_KEY)
  );
  const [insightsLastGen, setInsightsLastGen] = useState<string | null>(() =>
    localStorage.getItem(INSIGHTS_LASTGEN_KEY)
  );

  // Modals & Toasts
  const [deleteEntryIndex, setDeleteEntryIndex] = useState<number | null>(null);
  const [deleteProprietorIndex, setDeleteProprietorIndex] = useState<number | null>(null);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);
  const [pendingDiscardFn, setPendingDiscardFn] = useState<(() => void) | null>(null);
  const [infoModal, setInfoModal] = useState<{ title: string; msg: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastIdRef = useRef(0);

  const toast = useCallback((msg: string, type: '' | 'success' | 'error' = '') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const computed = useMemo(
    () => recalcAll(rows, openingCash, investorFunds, openingStock),
    [rows, openingCash, investorFunds, openingStock]
  );
  const overdueCount = useMemo(() => getOverdueProprietorCount(proprietors), [proprietors]);

  const [todayKey, setTodayKey] = useState(() => getLocalDateKey());

  useEffect(() => {
    const syncDate = () => {
      const next = getLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    };
    const timer = window.setInterval(syncDate, 60000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  const todayDisplayLabel = useMemo(
    () =>
      new Date().toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [todayKey]
  );

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => {
      const next = !prev;
      document.body.classList.toggle('dark-mode', next);
      localStorage.setItem(DARK_MODE_KEY, next ? '1' : '0');
      return next;
    });
  };

  const pushToTrash = (item: TrashItem) => {
    setTrashItems((prev) => {
      const next = [item, ...purgeExpiredTrash(prev)];
      localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const recordTouchedToday = (
    kind: 'rows' | 'proprietors' | 'incentives' | 'displaySlabs' | 'investorFunds',
    keyVal: string
  ) => {
    try {
      const storageKey = `ratna_touched_today_${kind}_v1`;
      const todayDisplay = getTodayDisplayDate();
      const raw = localStorage.getItem(storageKey);
      let keys: string[] = [];
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === todayDisplay && Array.isArray(parsed.keys)) {
          keys = parsed.keys;
        }
      }
      if (!keys.includes(keyVal)) keys.push(keyVal);
      localStorage.setItem(storageKey, JSON.stringify({ date: todayDisplay, keys }));
    } catch {
      // ignore storage errors
    }
  };

  const getTouchedTodayKeys = (
    kind: 'rows' | 'proprietors' | 'incentives' | 'displaySlabs' | 'investorFunds'
  ): Set<string> => {
    try {
      const storageKey = `ratna_touched_today_${kind}_v1`;
      const todayDisplay = getTodayDisplayDate();
      const raw = localStorage.getItem(storageKey);
      if (!raw) return new Set();
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === todayDisplay && Array.isArray(parsed.keys)) {
        return new Set(parsed.keys.filter((k: unknown): k is string => typeof k === 'string'));
      }
    } catch {
      // ignore
    }
    return new Set();
  };

  // Ledger Entry CRUD
  const handleSaveEntry = (entry: LedgerRow, editIndex: number) => {
    const nextRows =
      editIndex >= 0
        ? rows.map((r, i) => (i === editIndex ? entry : r))
        : [...rows, entry];
    const sorted = sortRowsChronologically(nextRows);
    setRows(sorted);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    recordTouchedToday('rows', entry.date);
    toast(
      editIndex >= 0 ? `Entry for ${entry.date} updated.` : `Entry for ${entry.date} saved.`,
      'success'
    );
  };

  const handleConfirmDeleteEntry = () => {
    if (deleteEntryIndex === null) return;
    const removed = rows[deleteEntryIndex];
    const calcRemoved = computed[deleteEntryIndex];
    if (removed) {
      pushToTrash(
        createTrashItem(
          'ledger',
          removed.date,
          `Delivered ${fmtMoney(removed.C)} · Collection ${fmtMoney(calcRemoved?.G ?? 0)}${
            removed.P ? ` · ${removed.P}` : ''
          }`,
          removed
        )
      );
    }
    const nextRows = rows.filter((_, i) => i !== deleteEntryIndex);
    setRows(nextRows);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRows));
    setDeleteEntryIndex(null);
    toast('Entry moved to Trash (recoverable for 7 days). Later balances recalculated.', 'success');
  };

  // Proprietors CRUD
  const handleSaveProprietor = (entry: Proprietor, editIndex: number) => {
    const next =
      editIndex >= 0
        ? proprietors.map((p, i) => (i === editIndex ? entry : p))
        : [...proprietors, entry];
    setProprietors(next);
    localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(next));
    recordTouchedToday('proprietors', entry.name);
    toast(
      editIndex >= 0
        ? `${entry.name} updated.`
        : `${entry.name} added to the due list.`,
      'success'
    );
  };

  const handleConfirmDeleteProprietor = () => {
    if (deleteProprietorIndex === null) return;
    const removed = proprietors[deleteProprietorIndex];
    if (removed) {
      const s = getProprietorSummary(removed);
      const removedTags = getProprietorEffectiveTags(removed).allTags;
      pushToTrash(
        createTrashItem(
          'proprietor',
          removed.name || 'Unnamed Proprietor',
          `${removed.shop ? `${removed.shop} · ` : ''}${
            removedTags.length > 0 ? `[${removedTags.join(', ')}] · ` : ''
          }Due Outstanding ${fmtMoney(s.netDue)}`,
          removed
        )
      );
    }
    const next = proprietors.filter((_, i) => i !== deleteProprietorIndex);
    setProprietors(next);
    localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(next));
    setDeleteProprietorIndex(null);
    toast(
      `${removed && removed.name ? removed.name : 'Proprietor'} moved to Trash (recoverable for 7 days).`,
      'success'
    );
  };

  // Monthly Incentive CRUD
  const handleSaveIncentive = (entry: IncentiveRow, editIndex: number) => {
    const next =
      editIndex >= 0
        ? incentiveRows.map((r, i) => (i === editIndex ? entry : r))
        : [...incentiveRows, entry];
    const sorted = sortRowsChronologically(next);
    setIncentiveRows(sorted);
    localStorage.setItem(INCENTIVE_STORAGE_KEY, JSON.stringify(sorted));
    recordTouchedToday('incentives', `${entry.date}__${entry.month}`);
    toast(
      editIndex >= 0
        ? `Incentive entry for ${formatIncentiveMonth(entry.month)} updated.`
        : `Incentive entry for ${formatIncentiveMonth(entry.month)} saved.`,
      'success'
    );
  };

  const handleDeleteIncentive = (idx: number) => {
    if (appMode === 'viewer') {
      toast('This is a read-only copy — deleting is disabled.', 'error');
      return;
    }
    const r = incentiveRows[idx];
    if (r) {
      const total = (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0));
      pushToTrash(
        createTrashItem(
          'incentive',
          `${formatIncentiveMonth(r.month) || r.date}`,
          `Entry ${r.date} · Total ${fmtMoney(total)}`,
          r
        )
      );
    }
    const next = incentiveRows.filter((_, i) => i !== idx);
    setIncentiveRows(next);
    localStorage.setItem(INCENTIVE_STORAGE_KEY, JSON.stringify(next));
    toast(`Incentive entry for ${r.date} moved to Trash (recoverable for 7 days).`, 'success');
  };

  // Display/Slab Adjustment CRUD
  const handleSaveDisplaySlab = (
    entry: Omit<DisplaySlabRow, 'id'> & { id?: string },
    editIndex: number
  ) => {
    const record: DisplaySlabRow = {
      id:
        entry.id ||
        `slab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      date: entry.date,
      ...(entry.month ? { month: entry.month } : {}),
      adjustment: entry.adjustment,
    };
    const next =
      editIndex >= 0
        ? displaySlabRows.map((r, i) => (i === editIndex ? record : r))
        : [...displaySlabRows, record];
    const sorted = sortRowsChronologically(next);
    setDisplaySlabRows(sorted);
    localStorage.setItem(DISPLAY_SLAB_STORAGE_KEY, JSON.stringify(sorted));
    recordTouchedToday('displaySlabs', record.id);
    toast(
      editIndex >= 0
        ? `Display/Slab adjustment for ${record.date} updated.`
        : `Display/Slab adjustment for ${record.date} saved.`,
      'success'
    );
  };

  const handleDeleteDisplaySlab = (idx: number) => {
    if (appMode === 'viewer') {
      toast('This is a read-only copy — deleting is disabled.', 'error');
      return;
    }
    const r = displaySlabRows[idx];
    if (r) {
      pushToTrash(
        createTrashItem(
          'display_slab',
          r.date,
          `${r.month ? `${formatIncentiveMonth(r.month)} · ` : ''}Adjustment ${fmtMoney(r.adjustment)}`,
          r
        )
      );
    }
    const next = displaySlabRows.filter((_, i) => i !== idx);
    setDisplaySlabRows(next);
    localStorage.setItem(DISPLAY_SLAB_STORAGE_KEY, JSON.stringify(next));
    toast(`Display/Slab adjustment for ${r.date} moved to Trash (recoverable for 7 days).`, 'success');
  };

  // Opening Cash, Opening Stock, Investor Funds & Targets & Insights Timestamp
  const handleSaveOpeningCash = (val: number) => {
    setOpeningCash(val);
    localStorage.setItem(OPENING_CASH_KEY, String(val));
  };

  const handleSaveOpeningStock = (val: number) => {
    setOpeningStock(val);
    localStorage.setItem(OPENING_STOCK_KEY, String(val));
  };

  const handleAddInvestorFund = (entry: Omit<InvestorFundEntry, 'id'>) => {
    if (appMode === 'viewer') {
      toast('This is a read-only copy — adding investor funds is disabled.', 'error');
      return;
    }
    const newEntry: InvestorFundEntry = {
      ...entry,
      id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    const next = sortRowsChronologically([...investorFunds, newEntry]);
    setInvestorFunds(next);
    localStorage.setItem(INVESTOR_FUND_KEY, JSON.stringify(next));
    recordTouchedToday('investorFunds', newEntry.id);
    toast(
      entry.type === 'given'
        ? `Fund of ${fmtMoney(entry.amount)} provided to Ratna Traders recorded for ${entry.date}. Closing Cash updated.`
        : `Investor fund of ${fmtMoney(entry.amount)} recorded for ${entry.date}. Closing Cash updated.`,
      'success'
    );
  };

  const handleDeleteInvestorFund = (id: string) => {
    if (appMode === 'viewer') {
      toast('This is a read-only copy — deleting is disabled.', 'error');
      return;
    }
    const removed = investorFunds.find((f) => f.id === id);
    if (removed) {
      const sign = removed.type === 'given' ? '-' : '+';
      const kindLabel = removed.type === 'given' ? ' (Fund Provide to Ratna Traders)' : '';
      pushToTrash(
        createTrashItem(
          'investor_fund',
          removed.date,
          `${sign}${fmtMoney(removed.amount)}${kindLabel}${removed.note ? ` · ${removed.note}` : ''}`,
          removed
        )
      );
    }
    const next = investorFunds.filter((f) => f.id !== id);
    setInvestorFunds(next);
    localStorage.setItem(INVESTOR_FUND_KEY, JSON.stringify(next));
    toast('Investor fund moved to Trash (recoverable for 7 days). Closing Cash recalculated.', 'success');
  };

  // Trash Restore / Permanent Delete / Empty
  const handleRestoreTrashItem = (trashId: string) => {
    const item = trashItems.find((t) => t.id === trashId);
    if (!item) return;

    if (item.type === 'ledger') {
      const row = item.payload as LedgerRow;
      if (rows.some((r) => r.date === row.date)) {
        toast(
          `An entry for ${row.date} already exists in Daily Entry. Remove or edit it first before restoring.`,
          'error'
        );
        return;
      }
      const sorted = sortRowsChronologically([...rows, row]);
      setRows(sorted);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    } else if (item.type === 'proprietor') {
      const p = item.payload as Proprietor;
      if (proprietors.some((ex) => ex.name.trim().toLowerCase() === p.name.trim().toLowerCase())) {
        toast(`A proprietor named "${p.name}" already exists in Due Proprietors.`, 'error');
        return;
      }
      const nextP = [...proprietors, p];
      setProprietors(nextP);
      localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(nextP));
    } else if (item.type === 'incentive') {
      const inc = item.payload as IncentiveRow;
      const sortedI = sortRowsChronologically([...incentiveRows, inc]);
      setIncentiveRows(sortedI);
      localStorage.setItem(INCENTIVE_STORAGE_KEY, JSON.stringify(sortedI));
    } else if (item.type === 'display_slab') {
      const slab = item.payload as DisplaySlabRow;
      if (displaySlabRows.some((s) => s.id === slab.id)) {
        toast('This Display/Slab adjustment entry is already restored.', 'error');
        return;
      }
      const sortedS = sortRowsChronologically([...displaySlabRows, slab]);
      setDisplaySlabRows(sortedS);
      localStorage.setItem(DISPLAY_SLAB_STORAGE_KEY, JSON.stringify(sortedS));
    } else if (item.type === 'investor_fund') {
      const fund = item.payload as InvestorFundEntry;
      if (investorFunds.some((f) => f.id === fund.id)) {
        toast('This investor fund entry is already restored.', 'error');
        return;
      }
      const sortedF = sortRowsChronologically([...investorFunds, fund]);
      setInvestorFunds(sortedF);
      localStorage.setItem(INVESTOR_FUND_KEY, JSON.stringify(sortedF));
    }

    const nextTrash = purgeExpiredTrash(trashItems).filter((t) => t.id !== trashId);
    setTrashItems(nextTrash);
    localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(nextTrash));
    toast(`Restored "${item.label}" successfully.`, 'success');
  };

  const handlePermanentDeleteTrashItem = (trashId: string) => {
    const nextTrash = purgeExpiredTrash(trashItems).filter((t) => t.id !== trashId);
    setTrashItems(nextTrash);
    localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(nextTrash));
    toast('Item permanently deleted from Trash.', 'success');
  };

  const handleConfirmEmptyTrash = () => {
    setTrashItems([]);
    localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify([]));
    setEmptyTrashOpen(false);
    toast('Trash emptied permanently.', 'success');
  };

  const handleSaveMonthlyTarget = (monthKey: string, target: MonthlyTarget) => {
    const next = { ...monthlyTargets, [monthKey]: target };
    setMonthlyTargets(next);
    localStorage.setItem(MONTHLY_TARGET_KEY, JSON.stringify(next));
  };

  const handleUpdateStatementMonth = (
    monthKey: string,
    patch: Partial<MonthlyStatementInputs>
  ) => {
    setStatementStore((prev) => {
      const next: FinancialStatementStore = {
        ...prev,
        byMonth: {
          ...prev.byMonth,
          [monthKey]: {
            ...(prev.byMonth[monthKey] || {}),
            ...patch,
          },
        },
      };
      localStorage.setItem(BS_EXTRAS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleMarkInsightsGenerated = (isoString: string) => {
    setInsightsLastGen(isoString);
    localStorage.setItem(INSIGHTS_LASTGEN_KEY, isoString);
  };

  // Cash Reconciliation Check Save / Delete
  const handleSaveCashCheck = (entry: Omit<CashCheckEntry, 'id' | 'checkedAt'>) => {
    const newCheck: CashCheckEntry = {
      ...entry,
      id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      checkedAt: new Date().toISOString(),
    };
    const next = [newCheck, ...cashChecks];
    setCashChecks(next);
    localStorage.setItem(CASH_CHECK_STORAGE_KEY, JSON.stringify(next));
    if (newCheck.difference === 0) {
      toast('ক্যাশ মিলেছে ✓ — আজকের ক্যাশ চেক সেভ হয়েছে।', 'success');
    } else if (newCheck.difference > 0) {
      toast(`ক্যাশ চেক সেভ হয়েছে (${fmtMoney(newCheck.difference)} বেশি আছে)।`, 'success');
    } else {
      toast(`ক্যাশ চেক সেভ হয়েছে (${fmtMoney(Math.abs(newCheck.difference))} শর্ট আছে!)।`, 'error');
    }
  };

  const handleDeleteCashCheck = (id: string) => {
    if (appMode === 'viewer') {
      toast('This is a read-only copy — deleting is disabled.', 'error');
      return;
    }
    const next = cashChecks.filter((c) => c.id !== id);
    setCashChecks(next);
    localStorage.setItem(CASH_CHECK_STORAGE_KEY, JSON.stringify(next));
    toast('Cash check record removed.', 'success');
  };

  // Export / Import
  const proprietorHasActivityOn = (p: Proprietor, dateStr: string) => {
    const history = Array.isArray(p.dueHistory) ? p.dueHistory : [];
    return history.some((h) => h.dueDate === dateStr || h.dueCollectionDate === dateStr);
  };

  const handleExportBackup = () => {
    const todayDisplay = getTodayDisplayDate();
    const touchedRowDates = getTouchedTodayKeys('rows');
    const touchedPropNames = getTouchedTodayKeys('proprietors');
    const touchedIncentiveKeys = getTouchedTodayKeys('incentives');
    const touchedSlabIds = getTouchedTodayKeys('displaySlabs');
    const touchedFundIds = getTouchedTodayKeys('investorFunds');

    const todaysRows = rows.filter(
      (r) => r.date === todayDisplay || touchedRowDates.has(r.date)
    );
    const todaysProprietors = proprietors.filter(
      (p) => proprietorHasActivityOn(p, todayDisplay) || touchedPropNames.has(p.name)
    );
    const todaysIncentives = incentiveRows.filter(
      (r) => r.date === todayDisplay || touchedIncentiveKeys.has(`${r.date}__${r.month}`)
    );
    const todaysDisplaySlabs = displaySlabRows.filter(
      (s) => s.date === todayDisplay || touchedSlabIds.has(s.id)
    );
    const todaysInvestorFunds = investorFunds.filter(
      (f) => f.date === todayDisplay || touchedFundIds.has(f.id)
    );
    const todaysCashChecks = cashChecks.filter((c) => c.date === todayDisplay);

    if (
      todaysRows.length === 0 &&
      todaysProprietors.length === 0 &&
      todaysIncentives.length === 0 &&
      todaysDisplaySlabs.length === 0 &&
      todaysInvestorFunds.length === 0 &&
      todaysCashChecks.length === 0
    ) {
      setInfoModal({
        title: 'No new data to export',
        msg: 'No new data found for export. Please do some operation and then export file.',
      });
      return;
    }

    const payload = {
      app: 'ratna_ledger',
      version: 2,
      exportedAt: new Date().toISOString(),
      exportDate: todayDisplay,
      rows: todaysRows,
      proprietors: todaysProprietors,
      incentiveRows: todaysIncentives,
      displaySlabRows: todaysDisplaySlabs,
      investorFunds: todaysInvestorFunds,
      cashChecks: todaysCashChecks,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`ratna_ledger_${stamp}.json`, payload);

    if (appMode === 'viewer') {
      const iso = new Date().toISOString();
      localStorage.setItem(BACKUP_REMINDER_KEY, iso);
      setLastFullBackup(iso);
    }

    const parts: string[] = [];
    if (todaysRows.length > 0) parts.push(`${todaysRows.length} ledger record(s)`);
    if (todaysProprietors.length > 0) parts.push(`${todaysProprietors.length} proprietor update(s)`);
    if (todaysIncentives.length > 0) parts.push(`${todaysIncentives.length} incentive record(s)`);
    if (todaysDisplaySlabs.length > 0) parts.push(`${todaysDisplaySlabs.length} Display/Slab entry(s)`);
    if (todaysInvestorFunds.length > 0) parts.push(`${todaysInvestorFunds.length} investor fund(s)`);
    if (todaysCashChecks.length > 0) parts.push(`${todaysCashChecks.length} cash check(s)`);
    toast(`Exported — ${parts.join(', ')}.`, 'success');
  };

  const handleExportFullBackup = () => {
    const activeTrash = purgeExpiredTrash(trashItems);
    if (
      rows.length === 0 &&
      proprietors.length === 0 &&
      incentiveRows.length === 0 &&
      displaySlabRows.length === 0 &&
      investorFunds.length === 0 &&
      cashChecks.length === 0 &&
      openingCash === 0 &&
      openingStock === 0 &&
      activeTrash.length === 0 &&
      Object.keys(monthlyTargets).length === 0 &&
      Object.keys(statementStore.byMonth).length === 0
    ) {
      setInfoModal({
        title: 'Nothing to back up',
        msg: 'There are no entries in the ledger yet. Add some entries first, then take a full backup.',
      });
      return;
    }

    const payload = {
      app: 'ratna_ledger',
      version: 2,
      exportedAt: new Date().toISOString(),
      fullBackup: true,
      rows,
      proprietors,
      incentiveRows,
      displaySlabRows,
      openingCash,
      openingStock,
      investorFunds,
      cashChecks,
      monthlyTargets,
      statementStore,
      trashItems: activeTrash,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`ratna_ledger_full_backup_${stamp}.json`, payload);

    const wasFridayLocked = isFridayMandatoryBackupPending(
      lastFullBackup,
      appMode,
      true,
      new Date()
    );
    const iso = new Date().toISOString();
    localStorage.setItem(BACKUP_REMINDER_KEY, iso);
    setLastFullBackup(iso);
    toast(
      wasFridayLocked
        ? 'শুক্রবারের Full Backup সম্পন্ন হয়েছে — সফটওয়্যার এখন ব্যবহারের জন্য প্রস্তুত!'
        : `Full backup saved — ${rows.length} ledger entries, ${proprietors.length} proprietors, ${incentiveRows.length} incentive entries.`,
      'success'
    );
  };

  const handleTriggerImport = () => {
    fileInputRef.current?.click();
  };

  const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || ''));
        const importedRows: LedgerRow[] = Array.isArray(parsed) ? parsed : parsed.rows || [];
        const importedProprietors: Proprietor[] = (
          Array.isArray(parsed) ? [] : parsed.proprietors || []
        ).map((p: Proprietor & { category?: string }) => {
          const cleanTags = normalizeProprietorCustomTags(
            p.tags !== undefined ? p.tags : p.category
          );
          return {
            name: p.name || '',
            shop: p.shop || '',
            address: p.address || '',
            mobile: p.mobile || '',
            ...(cleanTags.length > 0 ? { tags: cleanTags } : {}),
            dueHistory: Array.isArray(p.dueHistory) ? p.dueHistory : [],
          };
        });
        const importedIncentives: IncentiveRow[] = Array.isArray(parsed)
          ? []
          : parsed.incentiveRows || [];
        const importedDisplaySlabs: DisplaySlabRow[] = Array.isArray(parsed)
          ? []
          : Array.isArray(parsed.displaySlabRows)
            ? parsed.displaySlabRows
            : [];
        const importedInvestorFunds: InvestorFundEntry[] = Array.isArray(parsed)
          ? []
          : parsed.investorFunds || [];
        const importedCashChecks: CashCheckEntry[] = Array.isArray(parsed)
          ? []
          : Array.isArray(parsed.cashChecks)
            ? parsed.cashChecks
            : [];
        const importedMonthlyTargets: Record<string, MonthlyTarget> | undefined =
          !Array.isArray(parsed) &&
          parsed.monthlyTargets &&
          typeof parsed.monthlyTargets === 'object' &&
          !Array.isArray(parsed.monthlyTargets)
            ? parsed.monthlyTargets
            : undefined;
        const importedStatementStore: FinancialStatementStore | undefined =
          !Array.isArray(parsed) &&
          parsed.statementStore &&
          typeof parsed.statementStore === 'object' &&
          !Array.isArray(parsed.statementStore)
            ? {
                byMonth:
                  parsed.statementStore.byMonth &&
                  typeof parsed.statementStore.byMonth === 'object' &&
                  !Array.isArray(parsed.statementStore.byMonth)
                    ? parsed.statementStore.byMonth
                    : {},
                ...(typeof parsed.statementStore.cashAtBank === 'string'
                  ? { cashAtBank: parsed.statementStore.cashAtBank }
                  : {}),
                ...(typeof parsed.statementStore.deliveryVanExtra === 'string'
                  ? { deliveryVanExtra: parsed.statementStore.deliveryVanExtra }
                  : {}),
                ...(typeof parsed.statementStore.businessName === 'string'
                  ? { businessName: parsed.statementStore.businessName }
                  : {}),
              }
            : undefined;
        const importedTrash: TrashItem[] = Array.isArray(parsed)
          ? []
          : purgeExpiredTrash(parsed.trashItems || []);
        const isFullBackup = !Array.isArray(parsed) && parsed.fullBackup === true;
        const hasOpeningCash =
          !Array.isArray(parsed) && typeof parsed.openingCash === 'number' && isFinite(parsed.openingCash);
        const hasOpeningStock =
          !Array.isArray(parsed) && typeof parsed.openingStock === 'number' && isFinite(parsed.openingStock);

        if (!Array.isArray(importedRows) || !Array.isArray(importedProprietors)) {
          throw new Error('File format not recognized');
        }
        if (
          importedRows.length === 0 &&
          importedProprietors.length === 0 &&
          importedIncentives.length === 0 &&
          importedDisplaySlabs.length === 0 &&
          importedInvestorFunds.length === 0 &&
          importedCashChecks.length === 0 &&
          !(isFullBackup && (hasOpeningCash || hasOpeningStock || importedTrash.length > 0 || (importedMonthlyTargets && Object.keys(importedMonthlyTargets).length > 0) || (importedStatementStore && Object.keys(importedStatementStore.byMonth).length > 0)))
        ) {
          throw new Error('File contains no entries');
        }

        const validRows = importedRows.every(
          (r) => r && typeof r === 'object' && 'date' in r
        );
        const validProprietors = importedProprietors.every(
          (p) => p && typeof p === 'object' && 'name' in p
        );
        if (!validRows || !validProprietors) throw new Error('File format not recognized');

        if (isFullBackup) {
          setPendingImport({
            isFullBackup: true,
            exportedAt: parsed.exportedAt,
            openingCash: hasOpeningCash ? parsed.openingCash : null,
            openingStock: hasOpeningStock ? parsed.openingStock : null,
            rows: importedRows,
            proprietors: importedProprietors,
            incentiveRows: importedIncentives,
            displaySlabRows: importedDisplaySlabs,
            investorFunds: importedInvestorFunds,
            cashChecks: importedCashChecks,
            monthlyTargets: importedMonthlyTargets,
            statementStore: importedStatementStore,
            trashItems: importedTrash,
            rowDupes: [],
            propDupes: [],
          });
          return;
        }

        const dedupeByKey = <T,>(arr: T[], keyFn: (item: T) => string) => {
          const seen = new Map<string, T>();
          const dupeKeys: string[] = [];
          arr.forEach((item) => {
            const key = keyFn(item);
            if (seen.has(key) && !dupeKeys.includes(key)) dupeKeys.push(key);
            seen.set(key, item);
          });
          return { deduped: Array.from(seen.values()), dupeKeys };
        };

        const rowDedupe = dedupeByKey(importedRows, (r) => r.date);
        const propDedupe = dedupeByKey(importedProprietors, (p) => p.name);

        setPendingImport({
          isFullBackup: false,
          openingCash: null,
          openingStock: null,
          rows: rowDedupe.deduped,
          proprietors: propDedupe.deduped,
          incentiveRows: importedIncentives,
          displaySlabRows: importedDisplaySlabs,
          investorFunds: importedInvestorFunds,
          cashChecks: importedCashChecks,
          rowDupes: rowDedupe.dupeKeys,
          propDupes: propDedupe.dupeKeys,
        });
      } catch {
        toast(
          'Could not read this file — please choose a valid backup (.json) file.',
          'error'
        );
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;

    if (pendingImport.isFullBackup) {
      if (pendingImport.openingCash !== null) {
        localStorage.setItem(OPENING_CASH_KEY, String(pendingImport.openingCash));
        setOpeningCash(pendingImport.openingCash);
      }
      if (pendingImport.openingStock !== null && pendingImport.openingStock !== undefined) {
        localStorage.setItem(OPENING_STOCK_KEY, String(pendingImport.openingStock));
        setOpeningStock(pendingImport.openingStock);
      } else {
        localStorage.removeItem(OPENING_STOCK_KEY);
        setOpeningStock(0);
      }
      const sortedRows = sortRowsChronologically(pendingImport.rows);
      setRows(sortedRows);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sortedRows));

      setProprietors(pendingImport.proprietors);
      localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(pendingImport.proprietors));

      const sortedIncentives = sortRowsChronologically(pendingImport.incentiveRows);
      setIncentiveRows(sortedIncentives);
      localStorage.setItem(INCENTIVE_STORAGE_KEY, JSON.stringify(sortedIncentives));

      const sortedSlabs = sortRowsChronologically(pendingImport.displaySlabRows || []);
      setDisplaySlabRows(sortedSlabs);
      localStorage.setItem(DISPLAY_SLAB_STORAGE_KEY, JSON.stringify(sortedSlabs));

      const sortedFunds = sortRowsChronologically(pendingImport.investorFunds || []);
      setInvestorFunds(sortedFunds);
      localStorage.setItem(INVESTOR_FUND_KEY, JSON.stringify(sortedFunds));

      const nextChecks = pendingImport.cashChecks || [];
      setCashChecks(nextChecks);
      localStorage.setItem(CASH_CHECK_STORAGE_KEY, JSON.stringify(nextChecks));

      if (pendingImport.monthlyTargets) {
        setMonthlyTargets(pendingImport.monthlyTargets);
        localStorage.setItem(MONTHLY_TARGET_KEY, JSON.stringify(pendingImport.monthlyTargets));
      }

      if (pendingImport.statementStore) {
        setStatementStore(pendingImport.statementStore);
        localStorage.setItem(BS_EXTRAS_KEY, JSON.stringify(pendingImport.statementStore));
      } else {
        const emptyStore: FinancialStatementStore = { byMonth: {} };
        setStatementStore(emptyStore);
        localStorage.setItem(BS_EXTRAS_KEY, JSON.stringify(emptyStore));
      }

      const restoredTrash = purgeExpiredTrash(pendingImport.trashItems || []);
      setTrashItems(restoredTrash);
      localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(restoredTrash));

      const rowCount = pendingImport.rows.length;
      const propCount = pendingImport.proprietors.length;
      const incCount = pendingImport.incentiveRows.length;
      setPendingImport(null);

      toast(
        `Full backup restored — ${rowCount} ledger entries, ${propCount} proprietors, ${incCount} incentive entries. All previous data in this copy was replaced.`,
        'success'
      );
      return;
    }

    let importedRowCount = 0;
    let importedProprietorCount = 0;
    let importedIncentiveCount = 0;
    let importedSlabCount = 0;
    let importedFundCount = 0;
    let importedCheckCount = 0;

    if (pendingImport.rows.length > 0) {
      const mergedRows = [...rows];
      pendingImport.rows.forEach((importedRow) => {
        const idx = mergedRows.findIndex((r) => r.date === importedRow.date);
        if (idx >= 0) mergedRows[idx] = importedRow;
        else mergedRows.push(importedRow);
      });
      const sorted = sortRowsChronologically(mergedRows);
      setRows(sorted);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
      importedRowCount = pendingImport.rows.length;
    }

    if (pendingImport.proprietors.length > 0) {
      const mergedProps = [...proprietors];
      pendingImport.proprietors.forEach((importedP) => {
        const idx = mergedProps.findIndex((p) => p.name === importedP.name);
        if (idx >= 0) mergedProps[idx] = importedP;
        else mergedProps.push(importedP);
      });
      setProprietors(mergedProps);
      localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(mergedProps));
      importedProprietorCount = pendingImport.proprietors.length;
    }

    if (pendingImport.incentiveRows.length > 0) {
      const mergedIncentives = [...incentiveRows];
      pendingImport.incentiveRows.forEach((importedInc) => {
        const idx = mergedIncentives.findIndex(
          (r) => r.date === importedInc.date && r.month === importedInc.month
        );
        if (idx >= 0) mergedIncentives[idx] = importedInc;
        else mergedIncentives.push(importedInc);
      });
      const sortedI = sortRowsChronologically(mergedIncentives);
      setIncentiveRows(sortedI);
      localStorage.setItem(INCENTIVE_STORAGE_KEY, JSON.stringify(sortedI));
      importedIncentiveCount = pendingImport.incentiveRows.length;
    }

    if (pendingImport.displaySlabRows && pendingImport.displaySlabRows.length > 0) {
      const mergedSlabs = [...displaySlabRows];
      pendingImport.displaySlabRows.forEach((importedS) => {
        const idx = mergedSlabs.findIndex((s) => s.id === importedS.id);
        if (idx >= 0) mergedSlabs[idx] = importedS;
        else mergedSlabs.push(importedS);
      });
      const sortedS = sortRowsChronologically(mergedSlabs);
      setDisplaySlabRows(sortedS);
      localStorage.setItem(DISPLAY_SLAB_STORAGE_KEY, JSON.stringify(sortedS));
      importedSlabCount = pendingImport.displaySlabRows.length;
    }

    if (pendingImport.investorFunds && pendingImport.investorFunds.length > 0) {
      const mergedFunds = [...investorFunds];
      pendingImport.investorFunds.forEach((importedF) => {
        const idx = mergedFunds.findIndex((f) => f.id === importedF.id);
        if (idx >= 0) mergedFunds[idx] = importedF;
        else mergedFunds.push(importedF);
      });
      const sortedF = sortRowsChronologically(mergedFunds);
      setInvestorFunds(sortedF);
      localStorage.setItem(INVESTOR_FUND_KEY, JSON.stringify(sortedF));
      importedFundCount = pendingImport.investorFunds.length;
    }

    if (pendingImport.cashChecks && pendingImport.cashChecks.length > 0) {
      const mergedChecks = [...cashChecks];
      pendingImport.cashChecks.forEach((importedC) => {
        const idx = mergedChecks.findIndex((c) => c.id === importedC.id);
        if (idx >= 0) mergedChecks[idx] = importedC;
        else mergedChecks.push(importedC);
      });
      mergedChecks.sort(
        (a, b) => new Date(b.checkedAt).getTime() - new Date(a.checkedAt).getTime()
      );
      setCashChecks(mergedChecks);
      localStorage.setItem(CASH_CHECK_STORAGE_KEY, JSON.stringify(mergedChecks));
      importedCheckCount = pendingImport.cashChecks.length;
    }

    setPendingImport(null);

    const parts: string[] = [];
    if (importedRowCount > 0) {
      parts.push(`${importedRowCount} ledger entr${importedRowCount === 1 ? 'y' : 'ies'}`);
    }
    if (importedProprietorCount > 0) {
      parts.push(
        `${importedProprietorCount} proprietor${importedProprietorCount === 1 ? '' : 's'}`
      );
    }
    if (importedIncentiveCount > 0) {
      parts.push(
        `${importedIncentiveCount} incentive entr${importedIncentiveCount === 1 ? 'y' : 'ies'}`
      );
    }
    if (importedSlabCount > 0) {
      parts.push(
        `${importedSlabCount} Display/Slab entr${importedSlabCount === 1 ? 'y' : 'ies'}`
      );
    }
    if (importedFundCount > 0) {
      parts.push(`${importedFundCount} investor fund${importedFundCount === 1 ? '' : 's'}`);
    }
    if (importedCheckCount > 0) {
      parts.push(`${importedCheckCount} cash check${importedCheckCount === 1 ? '' : 's'}`);
    }
    toast(`Import complete — ${parts.join(', ')} merged in.`, 'success');
  };

  const activeTrashItems = useMemo(() => purgeExpiredTrash(trashItems), [trashItems]);

  const hasAnyBackupData =
    rows.length > 0 ||
    proprietors.length > 0 ||
    incentiveRows.length > 0 ||
    displaySlabRows.length > 0 ||
    investorFunds.length > 0 ||
    cashChecks.length > 0 ||
    openingCash !== 0 ||
    openingStock !== 0 ||
    activeTrashItems.length > 0 ||
    Object.keys(monthlyTargets).length > 0 ||
    Object.keys(statementStore.byMonth).length > 0;

  const fridayBackupLocked = useMemo(
    () => isFridayMandatoryBackupPending(lastFullBackup, appMode, hasAnyBackupData, new Date()),
    [lastFullBackup, appMode, hasAnyBackupData, todayKey]
  );

  const handleOpenProprietorDetail = (idx: number) => {
    if (fridayBackupLocked) {
      toast('আগে Overview-এর Full Backup নিন — তারপর সফটওয়্যার ব্যবহার করা যাবে।', 'error');
      return;
    }
    if (idx < 0 || idx >= proprietors.length) return;
    setSelectedProprietorIndex(idx);
    setActiveView('proprietor-detail');
  };

  const selectedProprietor =
    selectedProprietorIndex !== null ? proprietors[selectedProprietorIndex] || null : null;

  let currentView: ViewName = fridayBackupLocked
    ? 'dashboard'
    : appMode === 'viewer' && (activeView === 'insights' || activeView === 'trash')
      ? 'dashboard'
      : activeView;
  if (currentView === 'proprietor-detail' && !selectedProprietor) {
    currentView = 'proprietors';
  }

  return (
    <div className="app-shell">
      <Sidebar
        appMode={appMode}
        activeView={currentView}
        fridayBackupLocked={fridayBackupLocked}
        onSwitchView={(v) => {
          if (fridayBackupLocked && v !== 'dashboard') {
            toast('প্রতি শুক্রবার আগে Full Backup নিতে হবে — Overview-এর Full Backup বাটনে ক্লিক করুন।', 'error');
            setActiveView('dashboard');
            return;
          }
          if (appMode === 'viewer' && (v === 'insights' || v === 'trash')) return;
          if (v === 'trash') {
            const fresh = purgeExpiredTrash(trashItems);
            if (fresh.length !== trashItems.length) {
              setTrashItems(fresh);
              localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(fresh));
            }
          }
          setActiveView(v);
        }}
        overdueCount={overdueCount}
        trashCount={activeTrashItems.length}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
        onExportBackup={handleExportBackup}
        onTriggerImport={handleTriggerImport}
        onExportFullBackup={handleExportFullBackup}
        fileInputRef={fileInputRef}
        onImportFileChange={handleImportFileChange}
      />

      <main className="main">
        {currentView === 'dashboard' && (
          <OverviewView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            proprietors={proprietors}
            openingCash={openingCash}
            investorFunds={investorFunds}
            lastFullBackup={lastFullBackup}
            monthlyTargets={monthlyTargets}
            onSaveMonthlyTarget={handleSaveMonthlyTarget}
            onExportBackup={handleExportBackup}
            onExportFullBackup={handleExportFullBackup}
            onOpenProprietorDetail={handleOpenProprietorDetail}
            onToast={toast}
            fridayBackupLocked={fridayBackupLocked}
          />
        )}

        {currentView === 'entry' && (
          <DailyEntryView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            rows={rows}
            computed={computed}
            openingCash={openingCash}
            openingStock={openingStock}
            investorFunds={investorFunds}
            onSaveEntry={handleSaveEntry}
            onRequestDelete={(idx) => {
              if (appMode === 'viewer') {
                toast('This is a read-only copy — deleting is disabled.', 'error');
                return;
              }
              setDeleteEntryIndex(idx);
            }}
            onRequestDiscard={(fn) => setPendingDiscardFn(() => fn)}
            onToast={toast}
          />
        )}

        {currentView === 'report' && (
          <FullLedgerView
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            openingCash={openingCash}
            investorFunds={investorFunds}
          />
        )}

        {currentView === 'proprietors' && (
          <DueProprietorsView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            proprietors={proprietors}
            onSaveProprietor={handleSaveProprietor}
            onRequestDeleteProprietor={(idx) => {
              if (appMode === 'viewer') {
                toast('This is a read-only copy — deleting is disabled.', 'error');
                return;
              }
              setDeleteProprietorIndex(idx);
            }}
            onOpenProprietorDetail={handleOpenProprietorDetail}
            onRequestDiscard={(fn) => setPendingDiscardFn(() => fn)}
            onToast={toast}
          />
        )}

        {currentView === 'proprietor-detail' &&
          selectedProprietor !== null &&
          selectedProprietorIndex !== null && (
            <ProprietorDetailView
              appMode={appMode}
              proprietor={selectedProprietor}
              proprietorIndex={selectedProprietorIndex}
              onBack={() => setActiveView('proprietors')}
              onSaveProprietor={handleSaveProprietor}
              onToast={toast}
            />
          )}

        {currentView === 'incentive' && (
          <MonthlyIncentiveView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            incentiveRows={incentiveRows}
            onSaveIncentive={handleSaveIncentive}
            onDeleteIncentive={handleDeleteIncentive}
            onRequestDiscard={(fn) => setPendingDiscardFn(() => fn)}
            onToast={toast}
          />
        )}

        {currentView === 'display-slab' && (
          <DisplaySlabAdjustmentView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            rows={displaySlabRows}
            onSaveEntry={handleSaveDisplaySlab}
            onDeleteEntry={handleDeleteDisplaySlab}
            onRequestDiscard={(fn) => setPendingDiscardFn(() => fn)}
            onToast={toast}
          />
        )}

        {currentView === 'accounts' && (
          <AccountsView
            appMode={appMode}
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            proprietors={proprietors}
            incentiveRows={incentiveRows}
            displaySlabRows={displaySlabRows}
            openingCash={openingCash}
            openingStock={openingStock}
            investorFunds={investorFunds}
            cashChecks={cashChecks}
            onSaveOpeningCash={handleSaveOpeningCash}
            onSaveOpeningStock={handleSaveOpeningStock}
            onAddInvestorFund={handleAddInvestorFund}
            onDeleteInvestorFund={handleDeleteInvestorFund}
            onSaveCashCheck={handleSaveCashCheck}
            onDeleteCashCheck={handleDeleteCashCheck}
            onToast={toast}
          />
        )}

        {currentView === 'monthlyreport' && (
          <MonthlyReportView
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            proprietors={proprietors}
            incentiveRows={incentiveRows}
            displaySlabRows={displaySlabRows}
            openingCash={openingCash}
            openingStock={openingStock}
            investorFunds={investorFunds}
            statementStore={statementStore}
            onUpdateStatementMonth={handleUpdateStatementMonth}
          />
        )}

        {currentView === 'insights' && appMode === 'owner' && (
          <BusinessInsightsView
            todayDisplayLabel={todayDisplayLabel}
            computed={computed}
            proprietors={proprietors}
            incentiveRows={incentiveRows}
            displaySlabRows={displaySlabRows}
            lastGenerated={insightsLastGen}
            onMarkGenerated={handleMarkInsightsGenerated}
            onToast={toast}
          />
        )}

        {currentView === 'trash' && appMode === 'owner' && (
          <TrashView
            todayDisplayLabel={todayDisplayLabel}
            trashItems={activeTrashItems}
            onRestoreItem={handleRestoreTrashItem}
            onPermanentDeleteItem={handlePermanentDeleteTrashItem}
            onRequestEmptyTrash={() => setEmptyTrashOpen(true)}
          />
        )}
      </main>

      <ModalsAndToasts
        deleteEntryDate={deleteEntryIndex !== null ? rows[deleteEntryIndex]?.date || '' : null}
        onCloseDeleteEntry={() => setDeleteEntryIndex(null)}
        onConfirmDeleteEntry={handleConfirmDeleteEntry}
        deleteProprietorName={
          deleteProprietorIndex !== null
            ? proprietors[deleteProprietorIndex]?.name || 'this proprietor'
            : null
        }
        onCloseDeleteProprietor={() => setDeleteProprietorIndex(null)}
        onConfirmDeleteProprietor={handleConfirmDeleteProprietor}
        emptyTrashCount={emptyTrashOpen ? activeTrashItems.length : null}
        onCloseEmptyTrash={() => setEmptyTrashOpen(false)}
        onConfirmEmptyTrash={handleConfirmEmptyTrash}
        unsavedOpen={pendingDiscardFn !== null}
        onCloseUnsaved={() => setPendingDiscardFn(null)}
        onConfirmDiscard={() => {
          if (pendingDiscardFn) pendingDiscardFn();
          setPendingDiscardFn(null);
        }}
        infoModal={infoModal}
        onCloseInfoModal={() => setInfoModal(null)}
        pendingImport={pendingImport}
        existingRows={rows}
        existingProprietors={proprietors}
        onCloseImportModal={() => setPendingImport(null)}
        onConfirmImport={handleConfirmImport}
        toasts={toasts}
      />
    </div>
  );
}
