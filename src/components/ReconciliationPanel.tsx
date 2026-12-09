import React, { useMemo, useState } from 'react';
import {
  AppMode,
  CashCheckEntry,
  ComputedLedgerRow,
  Proprietor,
} from '../types/ledger';
import {
  BDT_DENOMINATIONS,
  computeDueReconciliation,
  fmtMoney,
  getCurrentClosingCash,
  getTodayDisplayDate,
} from '../utils/ledger';

interface ReconciliationPanelProps {
  appMode: AppMode;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  openingCash: number;
  investorFunds: { amount: number; date: string; id: string; note?: string }[];
  cashChecks: CashCheckEntry[];
  onSaveCashCheck: (entry: Omit<CashCheckEntry, 'id' | 'checkedAt'>) => void;
  onDeleteCashCheck: (id: string) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
  defaultOpen?: boolean;
}

export const ReconciliationPanel: React.FC<ReconciliationPanelProps> = ({
  appMode,
  computed,
  proprietors,
  openingCash,
  investorFunds,
  cashChecks,
  onSaveCashCheck,
  onDeleteCashCheck,
  onToast,
  defaultOpen = false,
}) => {
  const [expanded, setExpanded] = useState(defaultOpen);
  const [countMode, setCountMode] = useState<'notes' | 'manual'>('notes');
  const [noteCounts, setNoteCounts] = useState<Record<string, string>>({});
  const [coinExtra, setCoinExtra] = useState('');
  const [manualTotal, setManualTotal] = useState('');
  const [checkNote, setCheckNote] = useState('');

  const expectedCash = useMemo(
    () => getCurrentClosingCash(computed, openingCash, investorFunds),
    [computed, openingCash, investorFunds]
  );

  const dueRecon = useMemo(
    () => computeDueReconciliation(computed, proprietors),
    [computed, proprietors]
  );

  const notesSubtotal = useMemo(() => {
    return BDT_DENOMINATIONS.reduce((sum, denom) => {
      const cnt = Math.max(0, Math.floor(Number(noteCounts[String(denom)] || 0) || 0));
      return sum + denom * cnt;
    }, 0);
  }, [noteCounts]);

  const extraCoinsVal = Math.max(0, Number(coinExtra || 0) || 0);
  const hasAnyNoteInput =
    BDT_DENOMINATIONS.some((d) => Number(noteCounts[String(d)] || 0) > 0) || extraCoinsVal > 0;

  const countedCash =
    countMode === 'notes'
      ? notesSubtotal + extraCoinsVal
      : Math.max(0, Number(manualTotal || 0) || 0);

  const hasCountInput = countMode === 'notes' ? hasAnyNoteInput : manualTotal.trim() !== '';
  const cashDiff = countedCash - expectedCash;

  const latestCheck = cashChecks.length > 0 ? cashChecks[0] : null;

  const handleNoteChange = (denom: number, raw: string) => {
    if (raw === '') {
      setNoteCounts((prev) => ({ ...prev, [String(denom)]: '' }));
      return;
    }
    const num = Math.max(0, Math.floor(Number(raw) || 0));
    setNoteCounts((prev) => ({ ...prev, [String(denom)]: String(num) }));
  };

  const handleReset = () => {
    setNoteCounts({});
    setCoinExtra('');
    setManualTotal('');
    setCheckNote('');
  };

  const handleSave = () => {
    if (!hasCountInput) {
      onToast('ক্যাশ মেলানোর জন্য নোট সংখ্যা বা মোট টাকার পরিমাণ লিখুন।', 'error');
      return;
    }
    const cleanDenoms: Record<string, number> = {};
    if (countMode === 'notes') {
      BDT_DENOMINATIONS.forEach((d) => {
        const cnt = Math.max(0, Math.floor(Number(noteCounts[String(d)] || 0) || 0));
        if (cnt > 0) cleanDenoms[String(d)] = cnt;
      });
      if (extraCoinsVal > 0) cleanDenoms.coins = extraCoinsVal;
    }
    onSaveCashCheck({
      date: getTodayDisplayDate(),
      expectedCash,
      countedCash,
      difference: countedCash - expectedCash,
      denominations: Object.keys(cleanDenoms).length > 0 ? cleanDenoms : undefined,
      note: checkNote.trim(),
    });
    setCheckNote('');
  };

  const recentChecks = cashChecks.slice(0, 5);

  return (
    <div className="recon-card">
      <div className="recon-header">
        <div className="recon-title-wrap">
          <div className={`recon-icon ${dueRecon.isMatched ? 'ok' : 'warn'}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {dueRecon.isMatched ? (
                <>
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </>
              ) : (
                <>
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </>
              )}
            </svg>
          </div>
          <div>
            <div className="recon-title">Daily Cash &amp; Due Reconciliation (হিসাব মেলানো)</div>
            <div className="recon-sub">
              হাতে থাকা নগদ টাকা মেলান এবং Daily Entry বনাম Due Proprietors-এর গরমিল দেখুন।
            </div>
          </div>
        </div>
        <button
          type="button"
          className={`btn ${expanded ? 'btn-outline' : 'btn-primary'}`}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {expanded ? (
              <polyline points="18 15 12 9 6 15" />
            ) : (
              <polyline points="6 9 12 15 18 9" />
            )}
          </svg>
          {expanded ? 'Hide Cash Counter' : 'ক্যাশ গুনে মেলান'}
        </button>
      </div>

      {/* Automatic Due Mismatch Alert */}
      <div className={`recon-due-strip ${dueRecon.isMatched ? 'matched' : 'mismatch'}`}>
        <div className="recon-due-left">
          <span className={`recon-status-badge ${dueRecon.isMatched ? 'matched' : 'mismatch'}`}>
            {dueRecon.isMatched ? 'বাকি হিসাব মিলেছে ✓' : 'বাকি হিসাবে গরমিল!'}
          </span>
          <div className="recon-due-text">
            {dueRecon.isMatched ? (
              <span>
                Daily Entry Market Due ({fmtMoney(dueRecon.ledgerDueClosing)}) এবং Due Proprietors
                মোট বাকি ({fmtMoney(dueRecon.proprietorsDueTotal)}) একদম সমান আছে।
              </span>
            ) : (
              <span>
                Daily Entry Market Due: <strong>{fmtMoney(dueRecon.ledgerDueClosing)}</strong> বনাম
                Due Proprietors মোট বাকি: <strong>{fmtMoney(dueRecon.proprietorsDueTotal)}</strong>{' '}
                — পার্থক্য{' '}
                <strong className="recon-diff-em">
                  {fmtMoney(Math.abs(dueRecon.difference))}
                </strong>{' '}
                (
                {dueRecon.difference > 0
                  ? 'Daily Entry-তে বাকি বেশি দেখানো আছে — কোনো প্রোপ্রাইটরের বাকি তোলা বাকি থাকতে পারে'
                  : 'Due Proprietors-এ বাকি বেশি আছে — Daily Entry-তে আদায়/বাকি আপডেট বাদ পড়তে পারে'}
                )
              </span>
            )}
          </div>
        </div>
        {latestCheck && (
          <div className="recon-last-check-pill">
            <span>Last Cash Check ({latestCheck.date}): </span>
            <strong
              className={
                latestCheck.difference === 0
                  ? 'ok'
                  : latestCheck.difference > 0
                    ? 'excess'
                    : 'short'
              }
            >
              {latestCheck.difference === 0
                ? 'Matched ✓'
                : latestCheck.difference > 0
                  ? `+${fmtMoney(latestCheck.difference)} বেশি`
                  : `−${fmtMoney(Math.abs(latestCheck.difference))} শর্ট`}
            </strong>
          </div>
        )}
      </div>

      {/* Expandable Cash Note Counter */}
      {expanded && (
        <div className="recon-body">
          <div className="recon-mode-row">
            <div className="preset-chip-group">
              <button
                type="button"
                className={`preset-chip ${countMode === 'notes' ? 'active' : ''}`}
                onClick={() => setCountMode('notes')}
              >
                নোট গুনে হিসাব (Note Counter)
              </button>
              <button
                type="button"
                className={`preset-chip ${countMode === 'manual' ? 'active' : ''}`}
                onClick={() => setCountMode('manual')}
              >
                সরাসরি মোট টাকা (Quick Total)
              </button>
            </div>
            <button type="button" className="btn btn-ghost-dark" onClick={handleReset}>
              Clear
            </button>
          </div>

          {countMode === 'notes' ? (
            <div className="recon-notes-grid">
              {BDT_DENOMINATIONS.map((denom) => {
                const cnt = Math.max(0, Math.floor(Number(noteCounts[String(denom)] || 0) || 0));
                const sub = denom * cnt;
                return (
                  <div key={denom} className={`recon-note-box${cnt > 0 ? ' has-val' : ''}`}>
                    <div className="recon-note-label">৳{denom}</div>
                    <input
                      type="number"
                      min="0"
                      className="num"
                      placeholder="0"
                      value={noteCounts[String(denom)] || ''}
                      onChange={(e) => handleNoteChange(denom, e.target.value)}
                    />
                    <div className="recon-note-sub">{cnt > 0 ? fmtMoney(sub) : '—'}</div>
                  </div>
                );
              })}
              <div className={`recon-note-box${extraCoinsVal > 0 ? ' has-val' : ''}`}>
                <div className="recon-note-label">খুচরা / কয়েন</div>
                <input
                  type="number"
                  min="0"
                  className="num"
                  placeholder="৳0"
                  value={coinExtra}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '') setCoinExtra('');
                    else setCoinExtra(String(Math.max(0, Number(v) || 0)));
                  }}
                />
                <div className="recon-note-sub">
                  {extraCoinsVal > 0 ? fmtMoney(extraCoinsVal) : '—'}
                </div>
              </div>
            </div>
          ) : (
            <div className="recon-manual-box">
              <div className="field" style={{ maxWidth: 320 }}>
                <label className="field-label">হাতে গুনে পাওয়া মোট নগদ টাকা (৳)</label>
                <div className="input-with-icon">
                  <span className="currency-prefix">৳</span>
                  <input
                    type="number"
                    min="0"
                    className="num"
                    placeholder="0"
                    value={manualTotal}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === '') setManualTotal('');
                      else setManualTotal(String(Math.max(0, Number(v) || 0)));
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Live Cash Match Summary */}
          <div className="recon-summary-grid">
            <div className="recon-summary-item">
              <div className="recon-summary-label">হিসাব অনুযায়ী ক্যাশ (Expected)</div>
              <div className="recon-summary-val">{fmtMoney(expectedCash)}</div>
            </div>
            <div className="recon-summary-item">
              <div className="recon-summary-label">হাতে গোনা ক্যাশ (Counted)</div>
              <div className="recon-summary-val">{fmtMoney(countedCash)}</div>
            </div>
            <div
              className={`recon-summary-item result ${
                !hasCountInput
                  ? 'idle'
                  : cashDiff === 0
                    ? 'matched'
                    : cashDiff > 0
                      ? 'excess'
                      : 'short'
              }`}
            >
              <div className="recon-summary-label">ফলাফল / পার্থক্য</div>
              <div className="recon-summary-val">
                {!hasCountInput
                  ? 'নোট বা টাকা বসান'
                  : cashDiff === 0
                    ? 'ক্যাশ মিলেছে ✓ (৳0)'
                    : cashDiff > 0
                      ? `+${fmtMoney(cashDiff)} বেশি আছে`
                      : `−${fmtMoney(Math.abs(cashDiff))} শর্ট আছে!`}
              </div>
            </div>
          </div>

          <div className="recon-save-row">
            <input
              type="text"
              placeholder="মন্তব্য লিখুন (ঐচ্ছিক — যেমন: রাতের ক্লোজিং ক্যাশ চেক)..."
              value={checkNote}
              onChange={(e) => setCheckNote(e.target.value)}
            />
            <button type="button" className="btn btn-success" onClick={handleSave}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Save Cash Check
            </button>
          </div>

          {recentChecks.length > 0 && (
            <div className="recon-history">
              <div className="recon-history-title">সাম্প্রতিক ক্যাশ চেক রেকর্ড</div>
              <div className="recon-history-list">
                {recentChecks.map((chk) => {
                  const statusCls =
                    chk.difference === 0 ? 'matched' : chk.difference > 0 ? 'excess' : 'short';
                  return (
                    <div key={chk.id} className="recon-history-item">
                      <div className="recon-history-meta">
                        <span className="recon-history-date">{chk.date}</span>
                        <span className="recon-history-nums">
                          Expected {fmtMoney(chk.expectedCash)} · Counted {fmtMoney(chk.countedCash)}
                        </span>
                        {chk.note && <span className="recon-history-note">· {chk.note}</span>}
                      </div>
                      <div className="recon-history-right">
                        <span className={`recon-history-badge ${statusCls}`}>
                          {chk.difference === 0
                            ? 'Matched ✓'
                            : chk.difference > 0
                              ? `+${fmtMoney(chk.difference)} Excess`
                              : `−${fmtMoney(Math.abs(chk.difference))} Short`}
                        </span>
                        {appMode === 'owner' && (
                          <button
                            type="button"
                            className="investor-fund-del"
                            onClick={() => onDeleteCashCheck(chk.id)}
                            title="Delete check record"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
