import React, { useEffect, useRef, useState } from 'react';
import {
  AppMode,
  CashCheckEntry,
  ComputedLedgerRow,
  DisplaySlabRow,
  DueTransaction,
  IncentiveRow,
  InvestorFundEntry,
  PresetMode,
  Proprietor,
} from '../types/ledger';
import {
  fmtMoney,
  openNativeDatePicker,
  parseDisplayDate,
  pickerToDisplay,
} from '../utils/ledger';
import { ReconciliationPanel } from './ReconciliationPanel';

interface AccountsViewProps {
  appMode: AppMode;
  todayDisplayLabel: string;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  incentiveRows: IncentiveRow[];
  displaySlabRows: DisplaySlabRow[];
  openingCash: number;
  openingStock: number;
  investorFunds: InvestorFundEntry[];
  cashChecks: CashCheckEntry[];
  onSaveOpeningCash: (val: number) => void;
  onSaveOpeningStock: (val: number) => void;
  onAddInvestorFund: (entry: Omit<InvestorFundEntry, 'id'>) => void;
  onDeleteInvestorFund: (id: string) => void;
  onSaveCashCheck: (entry: Omit<CashCheckEntry, 'id' | 'checkedAt'>) => void;
  onDeleteCashCheck: (id: string) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  appMode,
  todayDisplayLabel,
  computed,
  proprietors,
  incentiveRows,
  displaySlabRows,
  openingCash,
  openingStock,
  investorFunds,
  cashChecks,
  onSaveOpeningCash,
  onSaveOpeningStock,
  onAddInvestorFund,
  onDeleteInvestorFund,
  onSaveCashCheck,
  onDeleteCashCheck,
  onToast,
}) => {
  const [preset, setPreset] = useState<PresetMode>('all');
  const [fromPicker, setFromPicker] = useState('');
  const [toPicker, setToPicker] = useState('');
  const [openingInput, setOpeningInput] = useState(openingCash ? String(openingCash) : '');
  const [openingStockInput, setOpeningStockInput] = useState(
    openingStock ? String(openingStock) : ''
  );
  const [fundDatePicker, setFundDatePicker] = useState(() => new Date().toISOString().slice(0, 10));
  const [fundAmountInput, setFundAmountInput] = useState('');
  const [fundNoteInput, setFundNoteInput] = useState('');
  const [givenDatePicker, setGivenDatePicker] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [givenAmountInput, setGivenAmountInput] = useState('');
  const [givenNoteInput, setGivenNoteInput] = useState('');

  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOpeningInput(openingCash ? String(openingCash) : '');
  }, [openingCash]);

  useEffect(() => {
    setOpeningStockInput(openingStock ? String(openingStock) : '');
  }, [openingStock]);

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

  const inRange = (d: Date | null) => {
    if (!d) return false;
    if (filterFrom && d < filterFrom) return false;
    if (filterTo && d > filterTo) return false;
    return true;
  };
  const beforeRange = (d: Date | null) => (filterFrom ? d !== null && d < filterFrom : false);

  const ledgerFiltered = computed.filter((r) => inRange(parseDisplayDate(r.date)));

  // 1. Cash Account, Fund received by Investor & Fund Provide to Ratna Traders
  const cashPriorRows = computed.filter((r) => beforeRange(parseDisplayDate(r.date)));
  const receivedFundsAll = investorFunds.filter((f) => f.type !== 'given');
  const givenFundsAll = investorFunds.filter((f) => f.type === 'given');

  const priorReceivedList = receivedFundsAll.filter((f) => beforeRange(parseDisplayDate(f.date)));
  const receivedFundsFiltered = hasFilter
    ? receivedFundsAll.filter((f) => inRange(parseDisplayDate(f.date)))
    : receivedFundsAll;
  const investorFundOpening = priorReceivedList.reduce((s, f) => s + (+(f.amount || 0)), 0);
  const investorFundIn = receivedFundsFiltered.reduce((s, f) => s + (+(f.amount || 0)), 0);
  const investorFundClosing = investorFundOpening + investorFundIn;

  const priorGivenList = givenFundsAll.filter((f) => beforeRange(parseDisplayDate(f.date)));
  const givenFundsFiltered = hasFilter
    ? givenFundsAll.filter((f) => inRange(parseDisplayDate(f.date)))
    : givenFundsAll;
  const investorGivenOpening = priorGivenList.reduce((s, f) => s + (+(f.amount || 0)), 0);
  const investorGivenOut = givenFundsFiltered.reduce((s, f) => s + (+(f.amount || 0)), 0);
  const investorGivenClosing = investorGivenOpening + investorGivenOut;

  const allActivityDates = [
    ...computed.map((r) => parseDisplayDate(r.date)),
    ...investorFunds.map((f) => parseDisplayDate(f.date)),
  ]
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());
  const firstActivityDate = allActivityDates.length ? allActivityDates[0] : null;
  const endsBeforeStart = !!(filterTo && firstActivityDate && filterTo < firstActivityDate);

  const priorLedgerNet = cashPriorRows.reduce(
    (s, r) => s + r.I - (+(r.L || 0)) - (+(r.M || 0)) - (+(r.R || 0)),
    0
  );
  const cashOpening =
    cashPriorRows.length === 0 &&
    priorReceivedList.length === 0 &&
    priorGivenList.length === 0 &&
    endsBeforeStart
      ? 0
      : openingCash + priorLedgerNet - investorFundOpening + investorGivenOpening;
  const cashIn = ledgerFiltered.reduce((s, r) => s + r.I, 0);
  const cashOut = ledgerFiltered.reduce(
    (s, r) => s + (+(r.L || 0)) + (+(r.M || 0)) + (+(r.R || 0)),
    0
  );
  const cashClosing = cashOpening + cashIn - investorFundIn + investorGivenOut - cashOut;

  // 3. Commission Account
  const commissionTotal = ledgerFiltered.reduce((s, r) => s + (+(r.N || 0)), 0);

  // 4. Incentive Account
  const incentiveFiltered = incentiveRows.filter((r) => inRange(parseDisplayDate(r.date)));
  const incentiveTotal = incentiveFiltered.reduce(
    (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
    0
  );

  // 5. Expense & Asset
  const expenseTotal = ledgerFiltered.reduce(
    (s, r) => s + (+(r.H || 0)) + (+(r.M || 0)),
    0
  );
  const assetTotal = ledgerFiltered.reduce((s, r) => s + (+(r.R || 0)), 0);

  // 6. Square Payable Account
  const displaySlabFiltered = displaySlabRows.filter((r) => inRange(parseDisplayDate(r.date)));
  const displaySlabTotal = displaySlabFiltered.reduce((s, r) => s + (+(r.adjustment || 0)), 0);

  const squarePriorRows = computed.filter((r) => beforeRange(parseDisplayDate(r.date)));
  const squarePriorCommission = squarePriorRows.reduce((s, r) => s + (+(r.N || 0)), 0);
  const squarePriorIncentive = incentiveRows
    .filter((r) => beforeRange(parseDisplayDate(r.date)))
    .reduce(
      (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
      0
    );
  const squarePriorDisplaySlab = displaySlabRows
    .filter((r) => beforeRange(parseDisplayDate(r.date)))
    .reduce((s, r) => s + (+(r.adjustment || 0)), 0);
  const squareOpening =
    squarePriorRows.reduce((s, r) => s + (+(r.productReceived || 0)) - (+(r.L || 0)), 0) -
    squarePriorCommission -
    squarePriorIncentive -
    squarePriorDisplaySlab;
  const squareReceived = ledgerFiltered.reduce((s, r) => s + (+(r.productReceived || 0)), 0);
  const squareSent = ledgerFiltered.reduce((s, r) => s + (+(r.L || 0)), 0);
  const squareClosing =
    squareOpening +
    squareReceived -
    squareSent -
    commissionTotal -
    incentiveTotal -
    displaySlabTotal;

  // 7. Proprietor Due Account
  const allTx: DueTransaction[] = [];
  proprietors.forEach((p) => (p.dueHistory || []).forEach((h) => allTx.push(h)));
  const propOpenGiven = allTx
    .filter((h) => (h.dueDate ? beforeRange(parseDisplayDate(h.dueDate)) : hasFilter))
    .reduce((s, h) => s + (+(h.dueAmount || 0)), 0);
  const propOpenCollected = allTx
    .filter((h) =>
      h.dueCollectionDate ? beforeRange(parseDisplayDate(h.dueCollectionDate)) : hasFilter
    )
    .reduce((s, h) => s + (+(h.dueCollection || 0)), 0);
  const propOpening = propOpenGiven - propOpenCollected;
  const propGiven = allTx
    .filter((h) => (h.dueDate ? inRange(parseDisplayDate(h.dueDate)) : !hasFilter))
    .reduce((s, h) => s + (+(h.dueAmount || 0)), 0);
  const propCollected = allTx
    .filter((h) =>
      h.dueCollectionDate ? inRange(parseDisplayDate(h.dueCollectionDate)) : !hasFilter
    )
    .reduce((s, h) => s + (+(h.dueCollection || 0)), 0);
  const propClosing = propOpening + propGiven - propCollected;

  // 8. Income & Profit/Loss
  const incomeTotal = commissionTotal + incentiveTotal;
  const profitLoss = incomeTotal - expenseTotal;
  const isProfit = profitLoss >= 0;

  // 9. Product Stock Account
  const hasStockTracked =
    openingStock !== 0 ||
    computed.some(
      (r) => +(r.productStock || 0) > 0 || +(r.productReceived || 0) > 0 || +(r.Q || 0) !== 0
    );
  const stockOpening = !hasStockTracked
    ? 0
    : cashPriorRows.length > 0
      ? cashPriorRows[cashPriorRows.length - 1].currentProductStock
      : endsBeforeStart
        ? 0
        : openingStock;
  const stockReceived = ledgerFiltered.reduce((s, r) => s + (+(r.productReceived || 0)), 0);
  const stockDelivered = ledgerFiltered.reduce((s, r) => s + (+(r.C || 0)), 0);
  const stockAdjustment = ledgerFiltered.reduce((s, r) => s + (+(r.Q || 0)), 0);
  const stockClosing = !hasStockTracked
    ? 0
    : ledgerFiltered.length > 0
      ? ledgerFiltered[ledgerFiltered.length - 1].currentProductStock
      : stockOpening;

  const handleSaveOpening = () => {
    const raw = openingInput.trim();
    const val = raw === '' ? 0 : Number(raw);
    if (!isFinite(val)) {
      onToast('Please enter a valid amount.', 'error');
      return;
    }
    onSaveOpeningCash(val);
    onToast(
      `Business opening cash set to ${fmtMoney(val)}. Closing Cash figures are updated everywhere.`,
      'success'
    );
  };

  const handleSaveOpeningStock = () => {
    const raw = openingStockInput.trim();
    const val = raw === '' ? 0 : Number(raw);
    if (!isFinite(val) || val < 0) {
      onToast('Please enter a valid opening stock amount.', 'error');
      return;
    }
    onSaveOpeningStock(val);
    onToast(
      `Opening product stock set to ${fmtMoney(val)}. All Current Product Stock figures updated.`,
      'success'
    );
  };

  const handleAddFund = () => {
    const amount = Number(fundAmountInput);
    if (!fundDatePicker) {
      onToast('Please choose a date for the investor fund.', 'error');
      return;
    }
    if (!isFinite(amount) || amount <= 0) {
      onToast('Please enter a valid positive amount.', 'error');
      return;
    }
    onAddInvestorFund({
      date: pickerToDisplay(fundDatePicker),
      amount,
      note: fundNoteInput.trim(),
      type: 'received',
    });
    setFundAmountInput('');
    setFundNoteInput('');
  };

  const handleAddGivenFund = () => {
    const amount = Number(givenAmountInput);
    if (!givenDatePicker) {
      onToast('Please choose a date for Fund Provide to Ratna Traders.', 'error');
      return;
    }
    if (!isFinite(amount) || amount <= 0) {
      onToast('Please enter a valid positive amount.', 'error');
      return;
    }
    onAddInvestorFund({
      date: pickerToDisplay(givenDatePicker),
      amount,
      note: givenNoteInput.trim(),
      type: 'given',
    });
    setGivenAmountInput('');
    setGivenNoteInput('');
  };

  const renderRow = (label: string, value: string, cls = '') => (
    <div className="account-row">
      <span className="account-row-label">{label}</span>
      <span className={`account-row-val ${cls}`}>{value}</span>
    </div>
  );

  return (
    <div id="view-accounts" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Accounts</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
      </div>

      <div className="date-filter-bar">
        <div className="preset-chip-group">
          <button
            className={`preset-chip ${preset === 'all' ? 'active' : ''}`}
            onClick={() => {
              setPreset('all');
              setFromPicker('');
              setToPicker('');
            }}
          >
            All Time
          </button>
          <button
            className={`preset-chip ${preset === 'this-month' ? 'active' : ''}`}
            onClick={() => {
              setPreset('this-month');
              setFromPicker('');
              setToPicker('');
            }}
          >
            This Month
          </button>
          <button
            className={`preset-chip ${preset === 'last-month' ? 'active' : ''}`}
            onClick={() => {
              setPreset('last-month');
              setFromPicker('');
              setToPicker('');
            }}
          >
            Last Month
          </button>
        </div>
        <div className="date-filter-group">
          <label className="date-filter-label">From</label>
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(fromRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(fromPicker)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={fromRef}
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
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(toRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(toPicker)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={toRef}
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
          <button
            className="btn btn-outline"
            onClick={() => {
              setPreset('all');
              setFromPicker('');
              setToPicker('');
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Clear
          </button>
        )}
        <div className="date-filter-status">
          {hasFilter
            ? `Showing ${ledgerFiltered.length} of ${computed.length} ledger entries`
            : 'Showing all-time totals'}
        </div>
      </div>

      <ReconciliationPanel
        appMode={appMode}
        computed={computed}
        proprietors={proprietors}
        openingCash={openingCash}
        investorFunds={investorFunds}
        cashChecks={cashChecks}
        onSaveCashCheck={onSaveCashCheck}
        onDeleteCashCheck={onDeleteCashCheck}
        onToast={onToast}
        defaultOpen={false}
      />

      <div className="account-grid">
        {/* Cash Account */}
        <div className="account-card">
          <div className="account-card-title">Cash Account</div>
          <div className="account-card-sub">
            হাতে থাকা নগদ টাকার হিসাব — Net Market Cash যোগ হয়, Sent to Square, Other Expenses ও Asset বাদ যায়।
          </div>
          {appMode === 'viewer' ? (
            <div className="opening-cash-set">
              <label>Business opening cash (set by owner)</label>
              <div className="opening-cash-value">{fmtMoney(openingCash)}</div>
            </div>
          ) : (
            <div className="opening-cash-set">
              <label htmlFor="opening-cash-input">Business opening cash (before first entry)</label>
              <div className="opening-cash-row">
                <input
                  id="opening-cash-input"
                  type="number"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  placeholder="0"
                />
                <button className="btn btn-primary" onClick={handleSaveOpening}>
                  Save
                </button>
              </div>
            </div>
          )}
          {renderRow('Opening Cash', fmtMoney(cashOpening))}
          {renderRow('Cash In (Net Market Cash)', fmtMoney(cashIn), 'pos')}
          {renderRow('Fund received by Investor', fmtMoney(investorFundIn), 'neg')}
          {renderRow('Fund Provide to Ratna Traders', fmtMoney(investorGivenOut), 'pos')}
          {renderRow('Cash Out (Square + Expenses)', fmtMoney(cashOut), 'neg')}
          <div className="account-closing-row">
            <span className="account-closing-label">Closing Cash</span>
            <span className={`account-closing-val ${cashClosing < 0 ? 'neg' : 'pos'}`}>
              {fmtMoney(cashClosing)}
            </span>
          </div>
        </div>

        {/* Fund received by Investor */}
        <div className="account-card">
          <div className="account-card-title">Fund received by Investor</div>
          <div className="account-card-sub">
            বিনিয়োগকারীর কাছ থেকে প্রাপ্ত মূলধন/তহবিল — এটি সরাসরি Cash Account-এর Closing Cash থেকে বিয়োগ হয়।
          </div>
          {appMode === 'owner' ? (
            <div className="investor-fund-box">
              <span className="investor-fund-box-label">Add fund received from investor</span>
              <div className="investor-fund-grid">
                <input
                  type="date"
                  value={fundDatePicker}
                  onChange={(e) => setFundDatePicker(e.target.value)}
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Amount (৳)"
                  value={fundAmountInput}
                  onChange={(e) => setFundAmountInput(e.target.value)}
                />
              </div>
              <div className="investor-fund-note-row">
                <input
                  type="text"
                  placeholder="Investor / note (optional)"
                  value={fundNoteInput}
                  onChange={(e) => setFundNoteInput(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleAddFund}>
                  Add
                </button>
              </div>
            </div>
          ) : (
            <div className="opening-cash-set">
              <label>Fund received by Investor (set by owner — view only)</label>
              <div className="opening-cash-value">{fmtMoney(investorFundClosing)}</div>
            </div>
          )}

          {receivedFundsFiltered.length > 0 && (
            <div className="investor-fund-list">
              {receivedFundsFiltered.map((f) => (
                <div key={f.id} className="investor-fund-item">
                  <div className="investor-fund-meta">
                    <span className="investor-fund-date">{f.date}</span>
                    {f.note && <span className="investor-fund-note">{f.note}</span>}
                  </div>
                  <div className="investor-fund-right">
                    <span className="investor-fund-amt neg">−{fmtMoney(f.amount)}</span>
                    {appMode === 'owner' && (
                      <button
                        className="investor-fund-del"
                        onClick={() => onDeleteInvestorFund(f.id)}
                        title="Delete entry"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {hasFilter && renderRow('Opening Balance', fmtMoney(investorFundOpening))}
          {renderRow('Received in Period', fmtMoney(investorFundIn), 'neg')}
          <div className="account-closing-row">
            <span className="account-closing-label">Total Fund Received</span>
            <span className="account-closing-val neg">{fmtMoney(investorFundClosing)}</span>
          </div>
        </div>

        {/* Fund Provide to Ratna Traders */}
        <div className="account-card">
          <div className="account-card-title">Fund Provide to Ratna Traders</div>
          <div className="account-card-sub">
            Ratna Traders-কে প্রদান করা তহবিল — এটি সরাসরি Cash Account-এর Closing Cash-এ যোগ হয়।
          </div>
          {appMode === 'owner' ? (
            <div className="investor-fund-box">
              <span className="investor-fund-box-label">Add fund provide to Ratna Traders</span>
              <div className="investor-fund-grid">
                <input
                  type="date"
                  value={givenDatePicker}
                  onChange={(e) => setGivenDatePicker(e.target.value)}
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Amount (৳)"
                  value={givenAmountInput}
                  onChange={(e) => setGivenAmountInput(e.target.value)}
                />
              </div>
              <div className="investor-fund-note-row">
                <input
                  type="text"
                  placeholder="Note (optional)"
                  value={givenNoteInput}
                  onChange={(e) => setGivenNoteInput(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleAddGivenFund}>
                  Add
                </button>
              </div>
            </div>
          ) : (
            <div className="opening-cash-set">
              <label>Fund Provide to Ratna Traders (set by owner — view only)</label>
              <div className="opening-cash-value">{fmtMoney(investorGivenClosing)}</div>
            </div>
          )}

          {givenFundsFiltered.length > 0 && (
            <div className="investor-fund-list">
              {givenFundsFiltered.map((f) => (
                <div key={f.id} className="investor-fund-item">
                  <div className="investor-fund-meta">
                    <span className="investor-fund-date">{f.date}</span>
                    {f.note && <span className="investor-fund-note">{f.note}</span>}
                  </div>
                  <div className="investor-fund-right">
                    <span className="investor-fund-amt">+{fmtMoney(f.amount)}</span>
                    {appMode === 'owner' && (
                      <button
                        className="investor-fund-del"
                        onClick={() => onDeleteInvestorFund(f.id)}
                        title="Delete entry"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {hasFilter && renderRow('Opening Balance', fmtMoney(investorGivenOpening))}
          {renderRow('Provided in Period', fmtMoney(investorGivenOut), 'pos')}
          <div className="account-closing-row">
            <span className="account-closing-label">Total Fund Provided</span>
            <span className="account-closing-val pos">{fmtMoney(investorGivenClosing)}</span>
          </div>
        </div>

        {/* Square Payable Account */}
        <div className="account-card">
          <div className="account-card-title">Square Payable Account</div>
          <div className="account-card-sub">
            Square-কে কত টাকা এখনও পরিশোধ বাকি — Received from Square (Product Received) থেকে Sent to Square, Commission, Incentive ও Display/Slab Adjustment বাদ দিয়ে হিসাব।
          </div>
          {renderRow('Opening Balance', fmtMoney(squareOpening))}
          {renderRow('Received from Square (+)', fmtMoney(squareReceived), 'neg')}
          {renderRow('Sent to Square (-)', fmtMoney(squareSent), 'pos')}
          {renderRow('Commission (-)', fmtMoney(commissionTotal), 'pos')}
          {renderRow('Incentive (-)', fmtMoney(incentiveTotal), 'pos')}
          {renderRow('Display/Slab Adjustment (-)', fmtMoney(displaySlabTotal), 'pos')}
          <div className="account-closing-row">
            <span className="account-closing-label">Payable to Square</span>
            <span className={`account-closing-val ${squareClosing > 0 ? 'neg' : 'pos'}`}>
              {fmtMoney(squareClosing)}
            </span>
          </div>
        </div>

        {/* Proprietor Due Account */}
        <div className="account-card">
          <div className="account-card-title">Proprietor Due Account</div>
          <div className="account-card-sub">
            Due Proprietors সেকশনের সব লেনদেন মিলিয়ে সামগ্রিক বাকির হিসাব।
          </div>
          {renderRow('Opening Outstanding', fmtMoney(propOpening))}
          {renderRow('New Due Given', fmtMoney(propGiven), 'neg')}
          {renderRow('Collected', fmtMoney(propCollected), 'pos')}
          <div className="account-closing-row">
            <span className="account-closing-label">Closing Outstanding</span>
            <span className={`account-closing-val ${propClosing > 0 ? 'neg' : 'pos'}`}>
              {fmtMoney(propClosing)}
            </span>
          </div>
        </div>

        {/* Product Stock Account */}
        <div className="account-card">
          <div className="account-card-title">Product Stock Account</div>
          <div className="account-card-sub">
            পণ্যের স্টকের হিসাব — পূর্বের স্টক থেকে Product Delivered বিয়োগ, Product Received যোগ ও Product Adjustment বিয়োগ হয়ে অটোমেটিক আপডেট হয়।
          </div>
          {appMode === 'viewer' ? (
            <div className="opening-cash-set">
              <label>Opening product stock (set by owner)</label>
              <div className="opening-cash-value">{fmtMoney(openingStock)}</div>
            </div>
          ) : (
            <div className="opening-cash-set">
              <label htmlFor="opening-stock-input">Opening product stock (before first entry)</label>
              <div className="opening-cash-row">
                <input
                  id="opening-stock-input"
                  type="number"
                  min="0"
                  value={openingStockInput}
                  onChange={(e) => setOpeningStockInput(e.target.value)}
                  placeholder="0"
                />
                <button className="btn btn-primary" onClick={handleSaveOpeningStock}>
                  Save
                </button>
              </div>
            </div>
          )}
          {renderRow('Opening Stock', fmtMoney(stockOpening))}
          {renderRow('Product Received (+)', fmtMoney(stockReceived), 'pos')}
          {renderRow('Product Delivered (-)', fmtMoney(stockDelivered), 'neg')}
          {renderRow(
            'Product Adjustment (-)',
            fmtMoney(stockAdjustment),
            stockAdjustment > 0 ? 'neg' : stockAdjustment < 0 ? 'pos' : ''
          )}
          <div className="account-closing-row">
            <span className="account-closing-label">Closing Product Stock</span>
            <span className={`account-closing-val ${stockClosing < 0 ? 'neg' : 'pos'}`}>
              {fmtMoney(stockClosing)}
            </span>
          </div>
        </div>

        {/* Commission Account */}
        <div className="account-card">
          <div className="account-card-title">Commission Account</div>
          <div className="account-card-sub">
            Product Delivered-এর ৪.৪% হিসেবে অর্জিত কমিশন (তথ্যভিত্তিক, Cash Account থেকে আলাদা)।
          </div>
          <div className="account-flow-total">{fmtMoney(commissionTotal)}</div>
        </div>

        {/* Incentive Account */}
        <div className="account-card">
          <div className="account-card-title">Incentive Account</div>
          <div className="account-card-sub">
            Monthly Incentive সেকশনের In Market + Collection + Bonus-এর যোগফল।
          </div>
          <div className="account-flow-total">{fmtMoney(incentiveTotal)}</div>
        </div>

        {/* Expense Account */}
        <div className="account-card">
          <div className="account-card-title">Expense Account</div>
          <div className="account-card-sub">
            Delivery Cost ও Other Expenses মিলিয়ে মোট অপারেশনাল খরচ।
          </div>
          <div className="account-flow-total">{fmtMoney(expenseTotal)}</div>
        </div>

        {/* Asset Account */}
        <div className="account-card">
          <div className="account-card-title">Asset Account</div>
          <div className="account-card-sub">
            Daily Entry-তে যোগ করা Asset-এর মোট পরিমাণ — Expense থেকে আলাদা, তাই Income/Profit হিসাবে ধরা হয় না।
          </div>
          <div className="account-flow-total">{fmtMoney(assetTotal)}</div>
        </div>

        {/* Income Account */}
        <div className="account-card">
          <div className="account-card-title">Income Account</div>
          <div className="account-card-sub">
            ব্যবসার মূল উপার্জন — Commission ও Incentive মিলিয়ে।
          </div>
          {renderRow('Commission', fmtMoney(commissionTotal), 'pos')}
          {renderRow('Incentive', fmtMoney(incentiveTotal), 'pos')}
          <div className="account-closing-row">
            <span className="account-closing-label">Total Income</span>
            <span className="account-closing-val pos">{fmtMoney(incomeTotal)}</span>
          </div>
        </div>

        {/* Profit / Loss */}
        <div className={`account-card pl-card ${isProfit ? 'is-profit' : 'is-loss'}`}>
          <div className="account-card-title">Profit / Loss</div>
          <div className="account-card-sub">
            Total Income বিয়োগ Total Expenses — ব্যবসার প্রকৃত লাভ-ক্ষতির হিসাব।
          </div>
          {renderRow('Total Income', fmtMoney(incomeTotal), 'pos')}
          {renderRow('Total Expenses', fmtMoney(expenseTotal), 'neg')}
          <div className={`pl-total ${isProfit ? 'is-profit' : 'is-loss'}`}>
            {fmtMoney(profitLoss)}
          </div>
          <span className={`pl-badge ${isProfit ? 'is-profit' : 'is-loss'}`}>
            {isProfit ? 'Net Profit' : 'Net Loss'}
          </span>
        </div>
      </div>
    </div>
  );
};
