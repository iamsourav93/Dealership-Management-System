import React, { useRef, useState } from 'react';
import {
  AppMode,
  ComputedLedgerRow,
  InvestorFundEntry,
  MonthlyTarget,
  PeriodMode,
  PresetMode,
  Proprietor,
} from '../types/ledger';
import {
  buildProprietorCallUrl,
  buildProprietorWhatsAppUrl,
  fmt,
  fmtMoney,
  getCurrentClosingCash,
  getCurrentMonthKey,
  getPeriodRange,
  getProprietorOverdueDays,
  getProprietorSummary,
  groupByMonth,
  MONTH_NAMES_FULL,
  openNativeDatePicker,
  parseDisplayDate,
  pickerToDisplay,
  shouldUseMonthlyView,
  sumMetricsForRange,
} from '../utils/ledger';

interface OverviewViewProps {
  appMode: AppMode;
  todayDisplayLabel: string;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  openingCash: number;
  investorFunds: InvestorFundEntry[];
  lastFullBackup: string | null;
  monthlyTargets: Record<string, MonthlyTarget>;
  onSaveMonthlyTarget: (monthKey: string, target: MonthlyTarget) => void;
  onExportBackup: () => void;
  onExportFullBackup: () => void;
  onOpenProprietorDetail?: (index: number) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
  fridayBackupLocked?: boolean;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  appMode,
  todayDisplayLabel,
  computed,
  proprietors,
  openingCash,
  investorFunds,
  lastFullBackup,
  monthlyTargets,
  onSaveMonthlyTarget,
  onExportBackup,
  onExportFullBackup,
  onOpenProprietorDetail,
  onToast,
  fridayBackupLocked = false,
}) => {
  const [preset, setPreset] = useState<PresetMode>('all');
  const [fromPicker, setFromPicker] = useState('');
  const [toPicker, setToPicker] = useState('');
  const [comparisonMode, setComparisonMode] = useState<PeriodMode>('month');
  const [targetEditOpen, setTargetEditOpen] = useState(false);
  const [targetCollectionInput, setTargetCollectionInput] = useState('');
  const [targetDeliveryInput, setTargetDeliveryInput] = useState('');

  const fromInputRef = useRef<HTMLInputElement>(null);
  const toInputRef = useRef<HTMLInputElement>(null);

  // Filter range
  let filterFrom: Date | null = null;
  let filterTo: Date | null = null;
  const now = new Date();

  if (preset === 'this-month') {
    filterFrom = new Date(now.getFullYear(), now.getMonth(), 1);
    filterTo = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  } else if (preset === 'last-month') {
    filterFrom = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    filterTo = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  } else if (preset === 'custom') {
    filterFrom = fromPicker ? new Date(`${fromPicker}T00:00:00`) : null;
    filterTo = toPicker ? new Date(`${toPicker}T23:59:59`) : null;
  }

  const hasFilter = !!(filterFrom || filterTo);

  const applyPreset = (p: PresetMode) => {
    setPreset(p);
    setFromPicker('');
    setToPicker('');
  };

  const clearFilter = () => {
    setPreset('all');
    setFromPicker('');
    setToPicker('');
  };

  const filtered = hasFilter
    ? computed.filter((r) => {
        const d = parseDisplayDate(r.date);
        if (!d) return false;
        if (filterFrom && d < filterFrom) return false;
        if (filterTo && d > filterTo) return false;
        return true;
      })
    : computed;

  const last = computed[computed.length - 1];
  const heroCash = getCurrentClosingCash(computed, openingCash, investorFunds);

  const totalDelivered = filtered.reduce((s, r) => s + (+(r.C || 0)), 0);
  const totalCollection = filtered.reduce((s, r) => s + r.G, 0);
  const totalSentSquare = filtered.reduce((s, r) => s + (+(r.L || 0)), 0);
  const totalExpenses = filtered.reduce((s, r) => s + (+(r.M || 0)) + (+(r.R || 0)), 0);

  // Backup reminder status
  let backupState: 'good' | 'warn' | 'danger' = 'danger';
  let backupTitle =
    appMode === 'viewer'
      ? 'You have not exported any data yet'
      : 'You have never taken a Full Backup';
  let backupSub =
    appMode === 'viewer'
      ? 'Regularly exporting keeps this copy in sync with the owner and protects against data loss.'
      : 'If your browser data is ever lost, everything would be unrecoverable. Please back up now.';

  if (lastFullBackup) {
    const lastDate = new Date(lastFullBackup);
    const daysAgo = Math.floor((new Date().getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    const dateStr = lastDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    if (daysAgo <= 6) {
      backupState = 'good';
      backupTitle =
        appMode === 'viewer'
          ? `Last export: ${daysAgo === 0 ? 'today' : `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`}`
          : `Last full backup: ${daysAgo === 0 ? 'today' : `${daysAgo} day${daysAgo === 1 ? '' : 's'} ago`}`;
      backupSub = `Taken on ${dateStr}. You're up to date.`;
    } else if (daysAgo <= 13) {
      backupState = 'warn';
      backupTitle =
        appMode === 'viewer'
          ? `Last export: ${daysAgo} days ago`
          : `Last full backup: ${daysAgo} days ago`;
      backupSub =
        appMode === 'viewer'
          ? `Taken on ${dateStr}. It's a good time to export again soon.`
          : `Taken on ${dateStr}. It's a good time to back up again soon.`;
    } else {
      backupState = 'danger';
      backupTitle =
        appMode === 'viewer'
          ? `Last export: ${daysAgo} days ago — overdue`
          : `Last full backup: ${daysAgo} days ago — overdue`;
      backupSub =
        appMode === 'viewer'
          ? `Taken on ${dateStr}. Please export soon to keep this copy safe and in sync.`
          : `Taken on ${dateStr}. Please back up now to avoid losing recent data.`;
    }
  }

  if (fridayBackupLocked) {
    backupState = 'danger';
    backupSub =
      'প্রতি শুক্রবার প্রথমবার সফটওয়্যার খোলার পর আগে এখানে ক্লিক করে Full Backup নিতে হবে — তারপর সফটওয়্যার ব্যবহারের জন্য প্রস্তুত হবে।';
  }

  // Period Comparison
  const compRange = getPeriodRange(comparisonMode);
  const curComp = sumMetricsForRange(computed, compRange.curFrom, compRange.curTo);
  const prevComp = sumMetricsForRange(computed, compRange.prevFrom, compRange.prevTo);
  const compMetrics = [
    { label: 'Product Delivered', cur: curComp.delivered, prev: prevComp.delivered, invert: false },
    { label: 'Total Collection', cur: curComp.collection, prev: prevComp.collection, invert: false },
    { label: 'Total Expenses', cur: curComp.expenses, prev: prevComp.expenses, invert: true },
    { label: 'Net Cash Change', cur: curComp.netCashChange, prev: prevComp.netCashChange, invert: false },
  ];

  // Monthly Target
  const monthKey = getCurrentMonthKey();
  const currentTarget = monthlyTargets[monthKey];
  const monthLabel = `${MONTH_NAMES_FULL[now.getMonth()]} ${now.getFullYear()}`;
  const monthRange = getPeriodRange('month');
  const monthActuals = sumMetricsForRange(computed, monthRange.curFrom, monthRange.curTo);

  const openTargetEditor = () => {
    setTargetCollectionInput(currentTarget?.collectionTarget ? String(currentTarget.collectionTarget) : '');
    setTargetDeliveryInput(currentTarget?.deliveryTarget ? String(currentTarget.deliveryTarget) : '');
    setTargetEditOpen(true);
  };

  const handleSaveTarget = () => {
    const collectionTarget = +targetCollectionInput || 0;
    const deliveryTarget = +targetDeliveryInput || 0;
    if (collectionTarget === 0 && deliveryTarget === 0) {
      onToast('Please enter at least one target amount.', 'error');
      return;
    }
    onSaveMonthlyTarget(monthKey, { collectionTarget, deliveryTarget });
    setTargetEditOpen(false);
    onToast("This month's target has been saved.", 'success');
  };

  // Charts
  const useMonthly = shouldUseMonthlyView(filtered);
  const chartData = useMonthly ? groupByMonth(filtered) : filtered;
  const granularityBadge = filtered.length === 0 ? '' : useMonthly ? 'Monthly totals' : 'Daily';
  const maxG = Math.max(...chartData.map((r) => Math.max(r.G, r.O, 1)), 1);
  const maxCK = Math.max(...chartData.map((r) => Math.max(+(r.C || 0), Math.abs(r.K), 1)), 1);

  // Top Due Holders
  const today = new Date();
  const withDue = proprietors
    .map((p) => ({ p, s: getProprietorSummary(p) }))
    .filter((x) => x.s.netDue > 0)
    .sort((a, b) => b.s.netDue - a.s.netDue)
    .slice(0, 10);
  const maxDue = withDue.length > 0 ? withDue[0].s.netDue : 0;

  // Expense Breakdown Donut
  const totalL = filtered.reduce((s, r) => s + (+(r.L || 0)), 0);
  const totalM = filtered.reduce((s, r) => s + (+(r.M || 0)) + (+(r.R || 0)), 0);
  const totalN = filtered.reduce((s, r) => s + (r.N || 0), 0);
  const totalMoved = totalL + totalM + totalN;
  const donutSegments = [
    { label: 'Sent to Square', value: totalL, color: 'var(--gold)' },
    { label: 'Other Expenses & Asset', value: totalM, color: 'var(--rust)' },
    { label: 'Commission Kept', value: totalN, color: 'var(--green)' },
  ].filter((s) => s.value > 0);

  const radius = 52;
  const cx = 66;
  const cy = 66;
  const strokeW = 22;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div id="view-dashboard" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Overview</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
      </div>

      {/* Backup Reminder */}
      <div className={`backup-reminder state-${backupState}${fridayBackupLocked ? ' friday-locked' : ''}`}>
        <div className="backup-reminder-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </div>
        <div className="backup-reminder-text">
          <div className="backup-reminder-title">
            <span>{backupTitle}</span>
            {fridayBackupLocked && (
              <span className="friday-lock-badge">শুক্রবার বাধ্যতামূলক · Friday Lock</span>
            )}
          </div>
          <div className="backup-reminder-sub">{backupSub}</div>
        </div>
        <button
          className="btn btn-primary"
          onClick={appMode === 'viewer' ? onExportBackup : onExportFullBackup}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          {fridayBackupLocked
            ? 'Full Backup নিন (Unlock)'
            : appMode === 'viewer'
              ? 'Export Data'
              : 'Backup Now'}
        </button>
      </div>

      <div className={`overview-workspace${fridayBackupLocked ? ' is-locked' : ''}`}>
        {fridayBackupLocked && (
          <div className="friday-lock-overlay">
            <div className="friday-lock-card">
              <div className="friday-lock-card-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
              <div className="friday-lock-card-title">শুক্রবারের বাধ্যতামূলক Full Backup</div>
              <div className="friday-lock-card-sub">
                আজ শুক্রবার — প্রতি শুক্রবার প্রথমবার সফটওয়্যার খোলার পর আগে উপরের{' '}
                <strong>&ldquo;Full Backup নিন (Unlock)&rdquo;</strong> বাটনে ক্লিক করে সম্পূর্ণ ডাটার ব্যাকআপ নিতে হবে।
                ব্যাকআপ নেওয়ার পর সফটওয়্যার ব্যবহারের জন্য প্রস্তুত হবে।
              </div>
              <div className="friday-lock-card-note">
                ব্যাকআপ সম্পন্ন হওয়া মাত্রই সব মেনু ও হিসাব আনলক হয়ে যাবে।
              </div>
            </div>
          </div>
        )}
        <div className="overview-workspace-inner" aria-hidden={fridayBackupLocked || undefined}>
          {/* Date Filter Bar */}
          <div className="date-filter-bar">
        <div className="preset-chip-group">
          <button
            className={`preset-chip ${preset === 'all' ? 'active' : ''}`}
            onClick={() => applyPreset('all')}
          >
            All Time
          </button>
          <button
            className={`preset-chip ${preset === 'this-month' ? 'active' : ''}`}
            onClick={() => applyPreset('this-month')}
          >
            This Month
          </button>
          <button
            className={`preset-chip ${preset === 'last-month' ? 'active' : ''}`}
            onClick={() => applyPreset('last-month')}
          >
            Last Month
          </button>
        </div>
        <div className="date-filter-group">
          <label className="date-filter-label">From</label>
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(fromInputRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(fromPicker)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={fromInputRef}
              type="date"
              className="date-native-input"
              value={fromPicker}
              onChange={(e) => {
                setFromPicker(e.target.value);
                setPreset('custom');
              }}
            />
          </div>
        </div>
        <div className="date-filter-group">
          <label className="date-filter-label">To</label>
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(toInputRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(toPicker)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={toInputRef}
              type="date"
              className="date-native-input"
              value={toPicker}
              onChange={(e) => {
                setToPicker(e.target.value);
                setPreset('custom');
              }}
            />
          </div>
        </div>
        {hasFilter && (
          <button className="btn btn-outline" onClick={clearFilter}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Clear
          </button>
        )}
        <div className="date-filter-status">
          {hasFilter ? `Showing ${filtered.length} of ${computed.length} entries` : 'Showing all-time totals'}
        </div>
      </div>

      {/* Hero Balance */}
      <div className="hero">
        <div className="hero-row">
          <div>
            <div className="hero-label">Cash in hand — current balance</div>
            <div className={`hero-value ${heroCash < 0 ? 'neg' : ''}`}>
              <span className="currency">৳</span>
              {heroCash.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-label">Due to date (current)</div>
              <div className="hero-stat-val rust">{fmtMoney(last ? last.K : 0)}</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-label">Total collected</div>
              <div className="hero-stat-val green">৳{fmt(totalCollection)}</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-label">Entries logged</div>
              <div className="hero-stat-val">{filtered.length}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Period Comparison */}
      <div className="comparison-card">
        <div className="comparison-head">
          <div className="sec-title" style={{ marginBottom: 0 }}>
            Period Comparison
          </div>
          <div className="preset-chip-group">
            {(['day', 'month', '6month', 'year'] as PeriodMode[]).map((mode) => (
              <button
                key={mode}
                className={`preset-chip ${comparisonMode === mode ? 'active' : ''}`}
                onClick={() => setComparisonMode(mode)}
              >
                {mode === 'day' ? 'Day' : mode === 'month' ? 'Month' : mode === '6month' ? '6 Months' : 'Year'}
              </button>
            ))}
          </div>
        </div>
        <div className="comparison-period-label">
          {compRange.curLabel} vs {compRange.prevLabel}
        </div>
        <div className="comparison-grid">
          {compMetrics.map((m) => {
            let changeBadge: React.ReactNode;
            if (prevComp.count === 0 && curComp.count === 0) {
              changeBadge = <span className="comparison-change flat">No data</span>;
            } else if (m.prev === 0) {
              if (m.cur === 0) {
                changeBadge = <span className="comparison-change flat">No change</span>;
              } else {
                const cls = m.invert ? 'neg' : 'pos';
                changeBadge = <span className={`comparison-change ${cls}`}>New activity</span>;
              }
            } else {
              const pct = ((m.cur - m.prev) / Math.abs(m.prev)) * 100;
              const arrow = pct > 0 ? '↑' : pct < 0 ? '↓' : '—';
              const isGood = m.invert ? pct <= 0 : pct >= 0;
              const cls = pct === 0 ? 'flat' : isGood ? 'pos' : 'neg';
              changeBadge = (
                <span className={`comparison-change ${cls}`}>
                  {arrow} {Math.abs(pct).toFixed(1)}%
                </span>
              );
            }
            return (
              <div key={m.label} className="comparison-item">
                <div className="comparison-label">{m.label}</div>
                <div className="comparison-value">{fmtMoney(m.cur)}</div>
                {changeBadge}
                <div className="comparison-prev">was {fmtMoney(m.prev)}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Target Card */}
      <div className="chart-card">
        {!currentTarget || (!currentTarget.collectionTarget && !currentTarget.deliveryTarget) ? (
          <div className="target-empty">
            <div className="target-row-label" style={{ marginBottom: 6 }}>
              {monthLabel} — Monthly Target
            </div>
            <div className="target-empty-text">
              এই মাসের জন্য এখনো কোনো Collection বা Delivery লক্ষ্যমাত্রা সেট করা হয়নি।
            </div>
            <button className="btn btn-primary" onClick={openTargetEditor}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              Set This Month&apos;s Target
            </button>
            {targetEditOpen && (
              <div className="target-edit-form">
                <div className="field">
                  <label className="field-label">Collection Target</label>
                  <input
                    type="number"
                    min="0"
                    className="num"
                    value={targetCollectionInput}
                    onChange={(e) => setTargetCollectionInput(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Delivery Target</label>
                  <input
                    type="number"
                    min="0"
                    className="num"
                    value={targetDeliveryInput}
                    onChange={(e) => setTargetDeliveryInput(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="form-actions">
                  <button className="btn btn-ghost-dark" onClick={() => setTargetEditOpen(false)}>
                    Cancel
                  </button>
                  <button className="btn btn-success" onClick={handleSaveTarget}>
                    Save Target
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="target-head">
              <div className="sec-title" style={{ marginBottom: 0 }}>
                {monthLabel} — Monthly Target
              </div>
              <button className="btn btn-outline" onClick={openTargetEditor}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit
              </button>
            </div>
            {[
              { label: 'Collection', actual: monthActuals.collection, target: currentTarget.collectionTarget },
              { label: 'Delivery', actual: monthActuals.delivered, target: currentTarget.deliveryTarget },
            ]
              .filter((row) => !!row.target)
              .map((row) => {
                const pct = Math.min(100, Math.round((row.actual / row.target) * 100));
                const hit = row.actual >= row.target;
                return (
                  <div key={row.label} className="target-row">
                    <div className="target-row-top">
                      <div className="target-row-label">{row.label}</div>
                      <div className="target-row-numbers">
                        {fmtMoney(row.actual)} / {fmtMoney(row.target)}
                        <span className={`target-row-pct ${hit ? 'hit' : 'pending'}`}>
                          {Math.round((row.actual / row.target) * 100)}%
                        </span>
                      </div>
                    </div>
                    <div className="target-bar-track">
                      <div
                        className={`target-bar-fill ${hit ? 'green' : 'teal'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            {targetEditOpen && (
              <div className="target-edit-form">
                <div className="field">
                  <label className="field-label">Collection Target</label>
                  <input
                    type="number"
                    min="0"
                    className="num"
                    value={targetCollectionInput}
                    onChange={(e) => setTargetCollectionInput(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Delivery Target</label>
                  <input
                    type="number"
                    min="0"
                    className="num"
                    value={targetDeliveryInput}
                    onChange={(e) => setTargetDeliveryInput(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="form-actions">
                  <button className="btn btn-ghost-dark" onClick={() => setTargetEditOpen(false)}>
                    Cancel
                  </button>
                  <button className="btn btn-success" onClick={handleSaveTarget}>
                    Save Target
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Stat Grid */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon teal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Total delivered</div>
          <div className="stat-value">৳{totalDelivered.toLocaleString('en-IN')}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon gold">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Sent to Square</div>
          <div className="stat-value">৳{totalSentSquare.toLocaleString('en-IN')}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon rust">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Other expenses &amp; Asset</div>
          <div className="stat-value">৳{totalExpenses.toLocaleString('en-IN')}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Days recorded</div>
          <div className="stat-value">{filtered.length.toLocaleString('en-IN')}</div>
        </div>
      </div>

      {/* Bar Chart 1 */}
      <div className="chart-card">
        <div className="sec-head">
          <div className="sec-title">Collection against cash retained</div>
          {granularityBadge && <span className="chart-granularity-badge">{granularityBadge}</span>}
        </div>
        <div className="chart-bars">
          {filtered.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
              No entries in this period.
            </div>
          ) : (
            chartData.map((r, idx) => {
              const lbl = 'label' in r ? r.label : r.date.split('/').slice(0, 2).join('/');
              return (
                <div key={idx} className="bar-group">
                  <div className="bar-stack">
                    <div
                      className="bar teal"
                      style={{ height: `${Math.max(2, (r.G / maxG) * 130)}px` }}
                      title={`Collection: ${fmtMoney(r.G)}`}
                    />
                    <div
                      className="bar green"
                      style={{ height: `${Math.max(2, (Math.max(0, r.O) / maxG) * 130)}px` }}
                      title={`Cash: ${fmtMoney(r.O)}`}
                    />
                  </div>
                  <div className="bar-label">{lbl}</div>
                </div>
              );
            })
          )}
        </div>
        <div className="chart-legend">
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--teal)' }} /> Total collection (G)
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--green)' }} /> Cash in hand (O)
          </div>
        </div>
      </div>

      {/* Bar Chart 2 */}
      <div className="chart-card">
        <div className="sec-head">
          <div className="sec-title">Product delivered against closing due</div>
          {granularityBadge && <span className="chart-granularity-badge">{granularityBadge}</span>}
        </div>
        <div className="chart-bars">
          {filtered.length === 0 ? (
            <div style={{ padding: 24, color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
              No entries in this period.
            </div>
          ) : (
            chartData.map((r, idx) => {
              const lbl = 'label' in r ? r.label : r.date.split('/').slice(0, 2).join('/');
              return (
                <div key={idx} className="bar-group">
                  <div className="bar-stack">
                    <div
                      className="bar teal"
                      style={{ height: `${Math.max(2, ((+(r.C || 0)) / maxCK) * 130)}px` }}
                      title={`Product delivered: ${fmtMoney(r.C)}`}
                    />
                    <div
                      className="bar rust"
                      style={{ height: `${Math.max(2, (Math.abs(r.K) / maxCK) * 130)}px` }}
                      title={`Closing due: ${fmtMoney(r.K)}`}
                    />
                  </div>
                  <div className="bar-label">{lbl}</div>
                </div>
              );
            })
          )}
        </div>
        <div className="chart-legend">
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--teal)' }} /> Product delivered (C)
          </div>
          <div className="legend-item">
            <div className="legend-dot" style={{ background: 'var(--rust)' }} /> Closing due (K)
          </div>
        </div>
      </div>

      {/* Bottom Chart Row */}
      <div className="chart-row">
        <div className="chart-card">
          <div className="sec-head">
            <div className="sec-title">Top Due Holders</div>
          </div>
          {withDue.length === 0 ? (
            <div style={{ padding: '16px 4px', color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
              No outstanding dues — everyone is settled up.
            </div>
          ) : (
            <div className="due-rank-list">
              {withDue.map((x, i) => {
                const pct = maxDue > 0 ? Math.max(2, (x.s.netDue / maxDue) * 100) : 0;
                const lastDueDateObj = parseDisplayDate(x.s.lastDueDate);
                const daysDue = lastDueDateObj
                  ? Math.floor((today.getTime() - lastDueDateObj.getTime()) / (1000 * 60 * 60 * 24))
                  : null;
                const overdueDays = getProprietorOverdueDays(x.p, today);
                const callUrl = buildProprietorCallUrl(x.p.mobile);
                const waUrl = buildProprietorWhatsAppUrl(x.p, overdueDays);
                return (
                  <div key={`${x.p.name}-${i}`} className="due-rank-item">
                    <div className="due-rank-number">{i + 1}</div>
                    <div className="due-rank-info">
                      <div className="due-rank-top-row">
                        <div className="due-rank-name">
                          {onOpenProprietorDetail ? (
                            <button
                              type="button"
                              className="prop-rank-link"
                              onClick={() => onOpenProprietorDetail(proprietors.indexOf(x.p))}
                              title="View full history & graphs"
                            >
                              {x.p.name || ''}
                            </button>
                          ) : (
                            x.p.name || ''
                          )}
                          {x.p.shop && <span className="due-rank-shop"> — {x.p.shop}</span>}
                          {(waUrl || callUrl) && (
                            <span className="mini-contact-actions">
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mini-contact-btn whatsapp"
                                  title="WhatsApp-এ বকেয়া মেসেজ পাঠান"
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                                  </svg>
                                </a>
                              )}
                              {callUrl && (
                                <a
                                  href={callUrl}
                                  className="mini-contact-btn call"
                                  title={`কল করুন (${x.p.mobile})`}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                  </svg>
                                </a>
                              )}
                            </span>
                          )}
                        </div>
                        <div className="due-rank-amount">
                          {fmtMoney(x.s.netDue)}
                          {daysDue !== null && (
                            <span className={`due-rank-days${daysDue > 10 ? ' overdue-alert' : ''}`}>
                              {daysDue} day{daysDue === 1 ? '' : 's'} due
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="due-rank-bar-track">
                        <div className="due-rank-bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="chart-card">
          <div className="sec-head">
            <div className="sec-title">Where the money went</div>
          </div>
          {totalMoved === 0 ? (
            <div style={{ padding: '20px 4px', color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
              No money movement recorded in this period.
            </div>
          ) : (
            <div className="expense-breakdown-wrap">
              <div className="expense-donut">
                <svg viewBox="0 0 132 132" width="150" height="150">
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill="none"
                    stroke="var(--paper-line)"
                    strokeWidth={strokeW}
                  />
                  {donutSegments.map((seg) => {
                    const pct = seg.value / totalMoved;
                    const dash = Math.max(0, pct * circumference - 1.5);
                    const gap = circumference - dash;
                    const offset = -cumulativePct * circumference;
                    cumulativePct += pct;
                    return (
                      <circle
                        key={seg.label}
                        cx={cx}
                        cy={cy}
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={strokeW}
                        strokeLinecap="round"
                        strokeDasharray={`${dash} ${gap}`}
                        strokeDashoffset={offset}
                        transform={`rotate(-90 ${cx} ${cy})`}
                      />
                    );
                  })}
                  <text
                    x={cx}
                    y={cy - 3}
                    textAnchor="middle"
                    fontFamily="'IBM Plex Mono', monospace"
                    fontSize="13"
                    fontWeight="700"
                    fill="var(--text)"
                  >
                    {fmtMoney(totalMoved)}
                  </text>
                  <text
                    x={cx}
                    y={cy + 13}
                    textAnchor="middle"
                    fontFamily="'DM Sans', sans-serif"
                    fontSize="9"
                    fill="var(--text-faint)"
                  >
                    total moved
                  </text>
                </svg>
              </div>
              <div className="expense-legend-list">
                {donutSegments.map((seg) => {
                  const pct = ((seg.value / totalMoved) * 100).toFixed(1);
                  return (
                    <div key={seg.label} className="expense-legend-item">
                      <div className="expense-legend-dot" style={{ background: seg.color }} />
                      <div className="expense-legend-text">
                        <div className="expense-legend-label">{seg.label}</div>
                        <div className="expense-legend-value">
                          {fmtMoney(seg.value)} <span className="expense-legend-pct">({pct}%)</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
        </div>
      </div>
    </div>
  );
};
