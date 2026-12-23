import React, { useMemo, useState } from 'react';
import {
  ComputedLedgerRow,
  DisplaySlabRow,
  FinancialStatementStore,
  IncentiveRow,
  InvestorFundEntry,
  MonthlyStatementInputs,
  Proprietor,
} from '../types/ledger';
import {
  computeMonthlyReportData,
  getCurrentMonthKey,
  getFiscalYearInfo,
  getFiscalYearStartYear,
  getMonthKeysInRange,
  MONTH_NAMES_FULL,
  parseDisplayDate,
  sumFiscalYearStatementInputs,
  sumMonthRangeStatementInputs,
} from '../utils/ledger';

type StatementTab = 'financial' | 'balancesheet';

function openMonthPickerSafe(el: HTMLInputElement | null): void {
  if (!el) return;
  try {
    (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
  } catch {
    // browsers without showPicker or blocked gesture fallback to native focus
  }
}

function fmtAmountBDT(v: number): string {
  const n = Number(v) || 0;
  const abs = Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return n < 0 ? `-${abs}` : abs;
}

function formatMonthKeyLabel(mk: string): string {
  const [yr, mo] = mk.split('-').map(Number);
  return `${MONTH_NAMES_FULL[(mo || 1) - 1] || ''} ${yr || ''}`.trim();
}

interface MonthlyReportViewProps {
  todayDisplayLabel: string;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  incentiveRows: IncentiveRow[];
  displaySlabRows: DisplaySlabRow[];
  openingCash: number;
  openingStock: number;
  investorFunds: InvestorFundEntry[];
  statementStore: FinancialStatementStore;
  onUpdateStatementMonth: (monthKey: string, patch: Partial<MonthlyStatementInputs>) => void;
}

const EMPTY_MONTH_INPUTS: MonthlyStatementInputs = {
  cashAtBank: '',
  deliveryVanExtra: '',
  miscIncome: '',
  officeGodownFare: '',
  productReceivedCost: '',
  deliveryVanRepairCost: '',
  electricityBill: '',
  internetBill: '',
  conveyance: '',
  miscExpenses: '',
  salary: '',
};

export const MonthlyReportView: React.FC<MonthlyReportViewProps> = ({
  todayDisplayLabel,
  computed,
  proprietors,
  incentiveRows,
  displaySlabRows,
  openingCash,
  openingStock,
  investorFunds,
  statementStore,
  onUpdateStatementMonth,
}) => {
  const [fsOpen, setFsOpen] = useState(false);
  const [reportTab, setReportTab] = useState<StatementTab>('financial');
  const [inputsOpen, setInputsOpen] = useState(false);

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    const addDate = (dt: Date | null) => {
      if (dt) keys.add(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
    };
    computed.forEach((r) => addDate(parseDisplayDate(r.date)));
    incentiveRows.forEach((r) => addDate(parseDisplayDate(r.date)));
    displaySlabRows.forEach((r) => addDate(parseDisplayDate(r.date)));
    investorFunds.forEach((f) => addDate(parseDisplayDate(f.date)));
    Object.keys(statementStore.byMonth || {}).forEach((mk) => {
      if (/^\d{4}-\d{2}$/.test(mk)) keys.add(mk);
    });
    keys.add(getCurrentMonthKey());
    return Array.from(keys).sort().reverse();
  }, [computed, incentiveRows, displaySlabRows, investorFunds, statementStore.byMonth]);

  const availableFiscalYears = useMemo(() => {
    const fyStarts = new Set<number>();
    availableMonths.forEach((mk) => {
      const [yr, mo] = mk.split('-').map(Number);
      if (yr && mo) fyStarts.add(getFiscalYearStartYear(yr, mo));
    });
    return Array.from(fyStarts).sort((a, b) => b - a);
  }, [availableMonths]);

  const defaultMonthKey = availableMonths[0] || getCurrentMonthKey();

  const [selectedFyStart, setSelectedFyStart] = useState<number>(() => availableFiscalYears[0]);
  const activeFyStart = availableFiscalYears.includes(selectedFyStart)
    ? selectedFyStart
    : availableFiscalYears[0];
  const fyInfo = useMemo(() => getFiscalYearInfo(activeFyStart), [activeFyStart]);

  const [incomeMode, setIncomeMode] = useState<'fy' | 'month'>('fy');
  const isIncomeMonthly = incomeMode === 'month';

  const [incomeFromMonth, setIncomeFromMonth] = useState<string>(defaultMonthKey);
  const [incomeToMonth, setIncomeToMonth] = useState<string>(defaultMonthKey);
  const normIncFrom = incomeFromMonth <= incomeToMonth ? incomeFromMonth : incomeToMonth;
  const normIncTo = incomeFromMonth <= incomeToMonth ? incomeToMonth : incomeFromMonth;
  const isIncomeSingleMonth = normIncFrom === normIncTo;
  const incRangeKeys = useMemo(
    () => getMonthKeysInRange(normIncFrom, normIncTo),
    [normIncFrom, normIncTo]
  );
  const incRangeLabel = isIncomeSingleMonth
    ? formatMonthKeyLabel(normIncFrom)
    : `${formatMonthKeyLabel(normIncFrom)} - ${formatMonthKeyLabel(normIncTo)}`;

  const defaultInputMonthInFy = useMemo(() => {
    const latestWithData = availableMonths.find((mk) => fyInfo.monthKeys.includes(mk));
    return latestWithData || fyInfo.monthKeys[0];
  }, [availableMonths, fyInfo]);

  const [selectedInputMonth, setSelectedInputMonth] = useState<string>(defaultInputMonthInFy);
  const inputSelectorMonthKeys = isIncomeMonthly ? incRangeKeys : fyInfo.monthKeys;
  const effectiveInputMonth = isIncomeMonthly
    ? isIncomeSingleMonth
      ? normIncFrom
      : incRangeKeys.includes(selectedInputMonth)
        ? selectedInputMonth
        : normIncTo
    : fyInfo.monthKeys.includes(selectedInputMonth)
      ? selectedInputMonth
      : defaultInputMonthInFy;

  const [selectedBsFyStart, setSelectedBsFyStart] = useState<number>(() => availableFiscalYears[0]);
  const activeBsFyStart = availableFiscalYears.includes(selectedBsFyStart)
    ? selectedBsFyStart
    : availableFiscalYears[0];
  const bsSelectedFyInfo = useMemo(() => getFiscalYearInfo(activeBsFyStart), [activeBsFyStart]);

  const [bsMode, setBsMode] = useState<'fy' | 'month'>('month');
  const isBsFyMode = bsMode === 'fy';

  const [bsFromMonth, setBsFromMonth] = useState<string>(defaultMonthKey);
  const [bsToMonth, setBsToMonth] = useState<string>(defaultMonthKey);
  const normBsFrom = bsFromMonth <= bsToMonth ? bsFromMonth : bsToMonth;
  const normBsTo = bsFromMonth <= bsToMonth ? bsToMonth : bsFromMonth;
  const isBsSingleMonth = normBsFrom === normBsTo;
  const bsRangeKeys = useMemo(
    () => getMonthKeysInRange(normBsFrom, normBsTo),
    [normBsFrom, normBsTo]
  );
  const [bsStartY, bsStartM] = normBsFrom.split('-').map(Number);
  const bsStartMonthName = MONTH_NAMES_FULL[(bsStartM || 1) - 1] || '';

  const bsTargetMonthKey = isBsFyMode ? `${bsSelectedFyInfo.endYear}-06` : normBsTo;
  const [bsY, bsM] = bsTargetMonthKey.split('-').map(Number);
  const bsEffectiveFyStart = isBsFyMode ? activeBsFyStart : getFiscalYearStartYear(bsY, bsM);
  const bsFyInfo = useMemo(() => getFiscalYearInfo(bsEffectiveFyStart), [bsEffectiveFyStart]);
  const bsLastDay = new Date(bsY, bsM, 0).getDate();
  const bsMonthName = MONTH_NAMES_FULL[(bsM || 1) - 1] || '';
  const bsFrom = isBsFyMode ? bsSelectedFyInfo.from : new Date(bsStartY, bsStartM - 1, 1);
  const bsTo = isBsFyMode ? bsSelectedFyInfo.to : new Date(bsY, bsM, 0, 23, 59, 59);
  const asAtLabel = isBsFyMode
    ? `BALANCE SHEET AS AT 30 JUNE ${bsSelectedFyInfo.endYear}`
    : isBsSingleMonth
      ? `BALANCE SHEET AS AT ${bsLastDay} ${bsMonthName.toUpperCase()} ${bsY}`
      : `BALANCE SHEET AS AT ${bsLastDay} ${bsMonthName.toUpperCase()} ${bsY} (1 ${bsStartMonthName} ${bsStartY} – ${bsLastDay} ${bsMonthName} ${bsY})`;

  // Income & Expenditure Statement period range (Full Fiscal Year OR Selected Month Duration)
  const [incStartY, incStartM] = normIncFrom.split('-').map(Number);
  const [incY, incM] = (isIncomeMonthly ? normIncTo : `${fyInfo.endYear}-06`)
    .split('-')
    .map(Number);
  const incStartMonthName = MONTH_NAMES_FULL[(incStartM || 1) - 1] || '';
  const incLastDay = new Date(incY, incM, 0).getDate();
  const incMonthName = MONTH_NAMES_FULL[(incM || 1) - 1] || '';
  const incFrom = isIncomeMonthly ? new Date(incStartY, incStartM - 1, 1) : fyInfo.from;
  const incTo = isIncomeMonthly ? new Date(incY, incM, 0, 23, 59, 59) : fyInfo.to;

  const periodData = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    incFrom,
    incTo,
    investorFunds,
    openingStock,
    displaySlabRows
  );
  const fyManualTotals = sumFiscalYearStatementInputs(statementStore, activeFyStart);
  const incRangeManualTotals = sumMonthRangeStatementInputs(statementStore, normIncFrom, normIncTo);
  const showMultiMonthHints = !isIncomeMonthly || !isIncomeSingleMonth;
  const activePeriodLabel = isIncomeMonthly ? incRangeLabel : fyInfo.label;
  const activeManualTotals = isIncomeMonthly ? incRangeManualTotals : fyManualTotals;

  const savedInputMonth = statementStore.byMonth[effectiveInputMonth] || {};
  const inputMonthValues: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...savedInputMonth,
  };

  // Balance Sheet data (selected FY or selected month duration ending at To month)
  const d = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    bsFrom,
    bsTo,
    investorFunds,
    openingStock,
    displaySlabRows
  );

  const savedBsMonth = statementStore.byMonth[bsTargetMonthKey] || {};
  const latestFieldInKeys = (keys: string[], field: 'cashAtBank' | 'deliveryVanExtra'): string => {
    for (let i = keys.length - 1; i >= 0; i -= 1) {
      const val = statementStore.byMonth[keys[i]]?.[field];
      if (val !== undefined && val !== '') return val;
    }
    return statementStore[field] || '';
  };
  const useLatestBsFallback = isBsFyMode || !isBsSingleMonth;
  const bsFallbackKeys = isBsFyMode ? bsFyInfo.monthKeys : bsRangeKeys;
  const monthInputs: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...(useLatestBsFallback
      ? {
          cashAtBank:
            savedBsMonth.cashAtBank !== undefined
              ? savedBsMonth.cashAtBank
              : latestFieldInKeys(bsFallbackKeys, 'cashAtBank'),
          deliveryVanExtra:
            savedBsMonth.deliveryVanExtra !== undefined
              ? savedBsMonth.deliveryVanExtra
              : latestFieldInKeys(bsFallbackKeys, 'deliveryVanExtra'),
        }
      : {
          ...(statementStore.cashAtBank ? { cashAtBank: statementStore.cashAtBank } : {}),
          ...(statementStore.deliveryVanExtra
            ? { deliveryVanExtra: statementStore.deliveryVanExtra }
            : {}),
          ...savedBsMonth,
        }),
  };

  // Income & Expenditure Statement figures (Full Fiscal Year OR Selected Month Duration)
  const commissionIncome = periodData.commissionTotal;
  const incentiveIncome = periodData.incentiveTotal;
  const miscIncome = showMultiMonthHints
    ? activeManualTotals.miscIncome
    : +(inputMonthValues.miscIncome || 0);
  const totalIncome = commissionIncome + incentiveIncome + miscIncome;

  const productDeliveryCost = periodData.deliveryCostTotal;
  const officeGodownFare = showMultiMonthHints
    ? activeManualTotals.officeGodownFare
    : +(inputMonthValues.officeGodownFare || 0);
  const productReceivedCost = showMultiMonthHints
    ? activeManualTotals.productReceivedCost
    : +(inputMonthValues.productReceivedCost || 0);
  const deliveryVanRepairCost = showMultiMonthHints
    ? activeManualTotals.deliveryVanRepairCost
    : +(inputMonthValues.deliveryVanRepairCost || 0);
  const electricityBill = showMultiMonthHints
    ? activeManualTotals.electricityBill
    : +(inputMonthValues.electricityBill || 0);
  const internetBill = showMultiMonthHints
    ? activeManualTotals.internetBill
    : +(inputMonthValues.internetBill || 0);
  const conveyance = showMultiMonthHints
    ? activeManualTotals.conveyance
    : +(inputMonthValues.conveyance || 0);
  const miscExpenses =
    periodData.otherExpenseTotal +
    (showMultiMonthHints ? activeManualTotals.miscExpenses : +(inputMonthValues.miscExpenses || 0));
  const salary = showMultiMonthHints
    ? activeManualTotals.salary
    : +(inputMonthValues.salary || 0);

  const totalExpenditure =
    productDeliveryCost +
    officeGodownFare +
    productReceivedCost +
    deliveryVanRepairCost +
    electricityBill +
    internetBill +
    conveyance +
    miscExpenses +
    salary;

  const netProfit = totalIncome - totalExpenditure;
  const isProfit = netProfit >= 0;

  // Net profit/loss for the Balance Sheet accounting note (FY YTD or selected month duration)
  const bsNoteData = isBsFyMode
    ? computeMonthlyReportData(
        computed,
        proprietors,
        incentiveRows,
        openingCash,
        bsFyInfo.from,
        bsTo,
        investorFunds,
        openingStock,
        displaySlabRows
      )
    : d;
  const bsNoteManual = isBsFyMode
    ? sumFiscalYearStatementInputs(statementStore, bsEffectiveFyStart, bsTargetMonthKey)
    : sumMonthRangeStatementInputs(statementStore, normBsFrom, normBsTo);
  const bsFyYtdIncome =
    bsNoteData.commissionTotal + bsNoteData.incentiveTotal + bsNoteManual.miscIncome;
  const bsFyYtdExpenditure =
    bsNoteData.deliveryCostTotal +
    bsNoteManual.officeGodownFare +
    bsNoteManual.productReceivedCost +
    bsNoteManual.deliveryVanRepairCost +
    bsNoteManual.electricityBill +
    bsNoteManual.internetBill +
    bsNoteManual.conveyance +
    bsNoteData.otherExpenseTotal +
    bsNoteManual.miscExpenses +
    bsNoteManual.salary;
  const bsFyYtdNetProfit = bsFyYtdIncome - bsFyYtdExpenditure;
  const bsFyYtdIsProfit = bsFyYtdNetProfit >= 0;
  const bsNotePeriodLabel = isBsFyMode
    ? bsFyInfo.label
    : isBsSingleMonth
      ? `${bsMonthName} ${bsY}`
      : `${formatMonthKeyLabel(normBsFrom)} - ${formatMonthKeyLabel(normBsTo)}`;
  const bsThroughLabel = isBsFyMode ? `June ${bsFyInfo.endYear}` : `${bsMonthName} ${bsY}`;

  // Balance Sheet
  const cashAtBank = +monthInputs.cashAtBank || 0;
  const cashInHand = d.cashClosing;
  const productStock = d.productStockClosing;
  const hasProprietorTxUpToMonth = proprietors.some((p) =>
    (p.dueHistory || []).some((h) => {
      const dueDt = h.dueDate ? parseDisplayDate(h.dueDate) : null;
      const colDt = h.dueCollectionDate ? parseDisplayDate(h.dueCollectionDate) : null;
      return (!dueDt && !colDt) || (dueDt && dueDt <= bsTo) || (colDt && colDt <= bsTo);
    })
  );
  const accountsReceivable = hasProprietorTxUpToMonth ? d.propClosing : d.dueClosing;
  const totalCurrentAssets = cashAtBank + cashInHand + productStock + accountsReceivable;

  const deliveryVan = d.assetCumulative + (+monthInputs.deliveryVanExtra || 0);
  const totalNonCurrentAssets = deliveryVan;
  const totalAssets = totalCurrentAssets + totalNonCurrentAssets;

  const accountsPayable = d.squareClosing;
  const totalLiabilities = accountsPayable;
  const capitalAndEquity = totalAssets - totalLiabilities;
  const totalLiabilitiesAndEquity = totalLiabilities + capitalAndEquity;

  return (
    <div id="view-monthlyreport" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Monthly Report</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
        <div className="topbar-actions">
          {fsOpen && (
            <button className="btn btn-outline" onClick={() => setTimeout(() => window.print(), 100)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download / Print
            </button>
          )}
        </div>
      </div>

      <div className="report-type-tabs">
        <button
          type="button"
          className={`report-type-tab ${fsOpen ? 'active' : ''}`}
          onClick={() => setFsOpen((prev) => !prev)}
        >
          Financial Statement
        </button>
      </div>

      {fsOpen && (
        <div className="report-sub-tabs">
          <button
            type="button"
            className={`report-sub-tab ${reportTab === 'financial' ? 'active' : ''}`}
            onClick={() => setReportTab('financial')}
          >
            Income &amp; Expenditure Statement
          </button>
          <button
            type="button"
            className={`report-sub-tab ${reportTab === 'balancesheet' ? 'active' : ''}`}
            onClick={() => setReportTab('balancesheet')}
          >
            Balance Sheet
          </button>
        </div>
      )}

      {!fsOpen ? (
        <div className="report-empty-prompt">
          <strong>Financial Statement</strong> ট্যাবে ক্লিক করে{' '}
          <strong>Income &amp; Expenditure Statement</strong> অথবা <strong>Balance Sheet</strong>{' '}
          দেখুন।
        </div>
      ) : (
        <>
          {reportTab === 'financial' ? (
            <div className="report-pickers-row">
              <div className={`report-month-picker ${incomeMode === 'fy' ? 'active' : ''}`}>
                <label htmlFor="report-fy-mode">
                  <input
                    id="report-fy-mode"
                    type="radio"
                    name="income-period-mode"
                    checked={incomeMode === 'fy'}
                    onChange={() => setIncomeMode('fy')}
                  />
                  অর্থবছর বেছে নিন
                </label>
                <select
                  id="report-fy-select"
                  aria-label="অর্থবছর বেছে নিন"
                  disabled={incomeMode !== 'fy'}
                  value={incomeMode === 'fy' ? String(activeFyStart) : ''}
                  onChange={(e) => {
                    if (incomeMode !== 'fy') return;
                    setSelectedFyStart(Number(e.target.value));
                  }}
                >
                  {incomeMode === 'month' && (
                    <option value="" disabled hidden>
                      —
                    </option>
                  )}
                  {availableFiscalYears.map((fyStart) => {
                    const info = getFiscalYearInfo(fyStart);
                    return (
                      <option key={info.key} value={String(fyStart)}>
                        {info.label}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className={`report-month-picker ${incomeMode === 'month' ? 'active' : ''}`}>
                <label htmlFor="report-income-month-mode">
                  <input
                    id="report-income-month-mode"
                    type="radio"
                    name="income-period-mode"
                    checked={incomeMode === 'month'}
                    onChange={() => setIncomeMode('month')}
                  />
                  মাস বেছে নিন
                </label>
                <div className="report-duration-inputs">
                  <input
                    id="report-income-month-from"
                    type="month"
                    aria-label="শুরুর মাস"
                    title={incomeMode === 'month' ? 'শুরুর মাস বেছে নিন' : 'প্রথমে রেডিও বাটন সিলেক্ট করুন'}
                    disabled={incomeMode !== 'month'}
                    value={incomeMode === 'month' ? incomeFromMonth : ''}
                    onClick={(e) => {
                      if (incomeMode !== 'month') return;
                      openMonthPickerSafe(e.currentTarget);
                    }}
                    onChange={(e) => {
                      if (incomeMode !== 'month') return;
                      const val = e.target.value;
                      if (!val) return;
                      setIncomeFromMonth(val);
                      if (val > incomeToMonth) setIncomeToMonth(val);
                    }}
                  />
                  <span className="report-duration-sep">–</span>
                  <input
                    id="report-income-month-to"
                    type="month"
                    aria-label="শেষের মাস"
                    title={incomeMode === 'month' ? 'শেষের মাস বেছে নিন' : 'প্রথমে রেডিও বাটন সিলেক্ট করুন'}
                    disabled={incomeMode !== 'month'}
                    value={incomeMode === 'month' ? incomeToMonth : ''}
                    onClick={(e) => {
                      if (incomeMode !== 'month') return;
                      openMonthPickerSafe(e.currentTarget);
                    }}
                    onChange={(e) => {
                      if (incomeMode !== 'month') return;
                      const val = e.target.value;
                      if (!val) return;
                      setIncomeToMonth(val);
                      if (val < incomeFromMonth) setIncomeFromMonth(val);
                    }}
                  />
                  {incomeMode === 'month' && !isIncomeSingleMonth && (
                    <span className="report-duration-tag">{incRangeKeys.length} Months</span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="report-pickers-row">
              <div className={`report-month-picker ${bsMode === 'fy' ? 'active' : ''}`}>
                <label htmlFor="report-bs-fy-mode">
                  <input
                    id="report-bs-fy-mode"
                    type="radio"
                    name="bs-period-mode"
                    checked={bsMode === 'fy'}
                    onChange={() => setBsMode('fy')}
                  />
                  অর্থবছর বেছে নিন
                </label>
                <select
                  id="report-bs-fy-select"
                  aria-label="অর্থবছর বেছে নিন"
                  disabled={bsMode !== 'fy'}
                  value={bsMode === 'fy' ? String(activeBsFyStart) : ''}
                  onChange={(e) => {
                    if (bsMode !== 'fy') return;
                    setSelectedBsFyStart(Number(e.target.value));
                  }}
                >
                  {bsMode === 'month' && (
                    <option value="" disabled hidden>
                      —
                    </option>
                  )}
                  {availableFiscalYears.map((fyStart) => {
                    const info = getFiscalYearInfo(fyStart);
                    return (
                      <option key={info.key} value={String(fyStart)}>
                        {info.label}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className={`report-month-picker ${bsMode === 'month' ? 'active' : ''}`}>
                <label htmlFor="report-bs-month-mode">
                  <input
                    id="report-bs-month-mode"
                    type="radio"
                    name="bs-period-mode"
                    checked={bsMode === 'month'}
                    onChange={() => setBsMode('month')}
                  />
                  মাস বেছে নিন
                </label>
                <div className="report-duration-inputs">
                  <input
                    id="report-bs-month-from"
                    type="month"
                    aria-label="শুরুর মাস"
                    title={bsMode === 'month' ? 'শুরুর মাস বেছে নিন' : 'প্রথমে রেডিও বাটন সিলেক্ট করুন'}
                    disabled={bsMode !== 'month'}
                    value={bsMode === 'month' ? bsFromMonth : ''}
                    onClick={(e) => {
                      if (bsMode !== 'month') return;
                      openMonthPickerSafe(e.currentTarget);
                    }}
                    onChange={(e) => {
                      if (bsMode !== 'month') return;
                      const val = e.target.value;
                      if (!val) return;
                      setBsFromMonth(val);
                      if (val > bsToMonth) setBsToMonth(val);
                    }}
                  />
                  <span className="report-duration-sep">–</span>
                  <input
                    id="report-bs-month-to"
                    type="month"
                    aria-label="শেষের মাস"
                    title={bsMode === 'month' ? 'শেষের মাস বেছে নিন' : 'প্রথমে রেডিও বাটন সিলেক্ট করুন'}
                    disabled={bsMode !== 'month'}
                    value={bsMode === 'month' ? bsToMonth : ''}
                    onClick={(e) => {
                      if (bsMode !== 'month') return;
                      openMonthPickerSafe(e.currentTarget);
                    }}
                    onChange={(e) => {
                      if (bsMode !== 'month') return;
                      const val = e.target.value;
                      if (!val) return;
                      setBsToMonth(val);
                      if (val < bsFromMonth) setBsFromMonth(val);
                    }}
                  />
                  {bsMode === 'month' && !isBsSingleMonth && (
                    <span className="report-duration-tag">{bsRangeKeys.length} Months</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {reportTab === 'financial' ? (
            <>
              <div className="fs-inputs-card">
                <div className="fs-inputs-head" onClick={() => setInputsOpen((prev) => !prev)}>
                  <div>
                    <div className="fs-inputs-title">
                      Income &amp; Expenditure Inputs —{' '}
                      {showMultiMonthHints
                        ? `${activePeriodLabel} (${formatMonthKeyLabel(effectiveInputMonth)})`
                        : formatMonthKeyLabel(normIncFrom)}
                    </div>
                    <div className="fs-inputs-sub">
                      {showMultiMonthHints
                        ? `নির্বাচিত সময়সীমার (${activePeriodLabel}) প্রতি মাসের আয় ও খরচ লিখুন — মোট ${inputSelectorMonthKeys.length} মাসের যোগফল নিচের Statement-এ যুক্ত হবে (প্রিন্টে লুকানো থাকবে)`
                        : `${formatMonthKeyLabel(normIncFrom)} মাসের আয় ও খরচ লিখুন — নিচের Statement-এ যুক্ত হবে (প্রিন্টে লুকানো থাকবে)`}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '6px 12px', fontSize: '12px' }}
                  >
                    {inputsOpen ? 'Hide' : 'Edit Inputs'}
                  </button>
                </div>

                {inputsOpen && (
                  <div className="fs-inputs-body">
                    {showMultiMonthHints && (
                      <div className="report-month-picker" style={{ marginBottom: 14 }}>
                        <label htmlFor="fs-input-month-select">
                          ইনপুটের মাস ({activePeriodLabel})
                        </label>
                        <select
                          id="fs-input-month-select"
                          value={effectiveInputMonth}
                          onChange={(e) => setSelectedInputMonth(e.target.value)}
                        >
                          {inputSelectorMonthKeys.map((mk) => (
                            <option key={mk} value={mk}>
                              {formatMonthKeyLabel(mk)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="fs-inputs-grid">
                      <div className="field">
                        <label className="field-label">Miscellaneous Income (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.miscIncome}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              miscIncome: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.miscIncome !== (+inputMonthValues.miscIncome || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.miscIncome)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Office &amp; Godown Fare (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.officeGodownFare}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              officeGodownFare: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.officeGodownFare !==
                            (+inputMonthValues.officeGodownFare || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.officeGodownFare)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Product Received Cost (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.productReceivedCost}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              productReceivedCost: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.productReceivedCost !==
                            (+inputMonthValues.productReceivedCost || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.productReceivedCost)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Delivery Van Repairing Cost (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.deliveryVanRepairCost}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              deliveryVanRepairCost: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.deliveryVanRepairCost !==
                            (+inputMonthValues.deliveryVanRepairCost || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.deliveryVanRepairCost)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Electricity Bill (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.electricityBill}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              electricityBill: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.electricityBill !==
                            (+inputMonthValues.electricityBill || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.electricityBill)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Internet Bill (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.internetBill}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              internetBill: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.internetBill !==
                            (+inputMonthValues.internetBill || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.internetBill)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Conveyance (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.conveyance}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              conveyance: e.target.value,
                            })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.conveyance !== (+inputMonthValues.conveyance || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.conveyance)}
                            </div>
                          )}
                      </div>
                      <div className="field">
                        <label className="field-label">Miscellaneous Expenses (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.miscExpenses}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, {
                              miscExpenses: e.target.value,
                            })
                          }
                        />
                        {(periodData.otherExpenseTotal > 0 ||
                          (showMultiMonthHints &&
                            activeManualTotals.miscExpenses !==
                              (+inputMonthValues.miscExpenses || 0))) && (
                          <div className="fs-input-hint">
                            {showMultiMonthHints &&
                              activeManualTotals.miscExpenses !==
                                (+inputMonthValues.miscExpenses || 0) &&
                              `Manual Total: Tk. ${fmtAmountBDT(activeManualTotals.miscExpenses)}`}
                            {periodData.otherExpenseTotal > 0 &&
                              `${
                                showMultiMonthHints &&
                                activeManualTotals.miscExpenses !==
                                  (+inputMonthValues.miscExpenses || 0)
                                  ? ' · '
                                  : ''
                              }+ Ledger Other Expenses: Tk. ${fmtAmountBDT(
                                periodData.otherExpenseTotal
                              )}`}
                          </div>
                        )}
                      </div>
                      <div className="field">
                        <label className="field-label">Salary (Tk.)</label>
                        <input
                          type="number"
                          className="num"
                          placeholder="0.00"
                          value={inputMonthValues.salary}
                          onChange={(e) =>
                            onUpdateStatementMonth(effectiveInputMonth, { salary: e.target.value })
                          }
                        />
                        {showMultiMonthHints &&
                          activeManualTotals.salary !== (+inputMonthValues.salary || 0) && (
                            <div className="fs-input-hint">
                              Total ({activePeriodLabel}): Tk.{' '}
                              {fmtAmountBDT(activeManualTotals.salary)}
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bs-paper fs-page-1">
                <h2 className="bs-a4-title">FINANCIAL STATEMENT</h2>
                <div className="bs-a4-subtitle">
                  {isIncomeMonthly
                    ? isIncomeSingleMonth
                      ? `For the Month Ended ${incLastDay} ${incMonthName} ${incY} (1 ${incMonthName} ${incY} – ${incLastDay} ${incMonthName} ${incY})`
                      : `For the Period 1 ${incStartMonthName} ${incStartY} – ${incLastDay} ${incMonthName} ${incY} (${incRangeKeys.length} Months)`
                    : `For the Fiscal Year Ended 30 June ${fyInfo.endYear} (1 July ${fyInfo.startYear} – 30 June ${fyInfo.endYear})`}
                </div>

                <div className="bs-a4-section-heading">Income &amp; Expenditure Statement</div>
                <table className="bs-a4-table">
                  <thead>
                    <tr>
                      <th>Particulars</th>
                      <th className="bs-amt-col">Amount (Tk.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Commission Income</td>
                      <td className="bs-amt-col">{fmtAmountBDT(commissionIncome)}</td>
                    </tr>
                    <tr>
                      <td>Incentive Income</td>
                      <td className="bs-amt-col">{fmtAmountBDT(incentiveIncome)}</td>
                    </tr>
                    <tr>
                      <td>Miscellaneous Income</td>
                      <td className="bs-amt-col">{fmtAmountBDT(miscIncome)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL INCOME</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalIncome)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="bs-a4-section-heading title-case">Expenditure</div>
                <table className="bs-a4-table">
                  <thead>
                    <tr>
                      <th>Particulars</th>
                      <th className="bs-amt-col">Amount (Tk.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Product Delivery Cost</td>
                      <td className="bs-amt-col">{fmtAmountBDT(productDeliveryCost)}</td>
                    </tr>
                    <tr>
                      <td>Office &amp; Godown Fare</td>
                      <td className="bs-amt-col">{fmtAmountBDT(officeGodownFare)}</td>
                    </tr>
                    <tr>
                      <td>Product Received Cost</td>
                      <td className="bs-amt-col">{fmtAmountBDT(productReceivedCost)}</td>
                    </tr>
                    <tr>
                      <td>Delivery Van Repairing Cost</td>
                      <td className="bs-amt-col">{fmtAmountBDT(deliveryVanRepairCost)}</td>
                    </tr>
                    <tr>
                      <td>Electricity Bill</td>
                      <td className="bs-amt-col">{fmtAmountBDT(electricityBill)}</td>
                    </tr>
                    <tr>
                      <td>Internet Bill</td>
                      <td className="bs-amt-col">{fmtAmountBDT(internetBill)}</td>
                    </tr>
                    <tr>
                      <td>Conveyance</td>
                      <td className="bs-amt-col">{fmtAmountBDT(conveyance)}</td>
                    </tr>
                    <tr>
                      <td>Miscellaneous Expenses</td>
                      <td className="bs-amt-col">{fmtAmountBDT(miscExpenses)}</td>
                    </tr>
                    <tr>
                      <td>Salary</td>
                      <td className="bs-amt-col">{fmtAmountBDT(salary)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL EXPENDITURE</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalExpenditure)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>
                        {isIncomeMonthly
                          ? isIncomeSingleMonth
                            ? `NET ${isProfit ? 'PROFIT' : 'LOSS'} FOR ${incMonthName.toUpperCase()} ${incY}`
                            : `NET ${isProfit ? 'PROFIT' : 'LOSS'} FOR ${incStartMonthName.toUpperCase()} ${incStartY} - ${incMonthName.toUpperCase()} ${incY}`
                          : `NET ${isProfit ? 'PROFIT' : 'LOSS'} FOR JULY ${fyInfo.startYear} - JUNE ${fyInfo.endYear}`}
                      </td>
                      <td className="bs-amt-col">{fmtAmountBDT(netProfit)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="bs-a4-note">
                  <strong>
                    Net {isProfit ? 'profit' : 'loss'} ({activePeriodLabel}):
                  </strong>{' '}
                  Tk. {fmtAmountBDT(totalIncome)} total income less Tk.{' '}
                  {fmtAmountBDT(totalExpenditure)} total expenditure = Tk. {fmtAmountBDT(netProfit)}.
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bs-extras-bar" style={{ maxWidth: 794, margin: '0 auto 18px' }}>
                <div className="field">
                  <label className="field-label">Cash at Bank (Tk.)</label>
                  <input
                    type="number"
                    className="num"
                    placeholder="0.00"
                    value={monthInputs.cashAtBank}
                    onChange={(e) =>
                      onUpdateStatementMonth(bsTargetMonthKey, { cashAtBank: e.target.value })
                    }
                  />
                </div>
                <div className="field">
                  <label className="field-label">Delivery Van / Fixed Asset Extra (Tk.)</label>
                  <input
                    type="number"
                    className="num"
                    placeholder="0.00"
                    value={monthInputs.deliveryVanExtra}
                    onChange={(e) =>
                      onUpdateStatementMonth(bsTargetMonthKey, {
                        deliveryVanExtra: e.target.value,
                      })
                    }
                  />
                  {d.assetCumulative > 0 && (
                    <div className="fs-input-hint">
                      + Ledger Cumulative Asset: Tk. {fmtAmountBDT(d.assetCumulative)}
                    </div>
                  )}
                </div>
              </div>

              <div className="bs-paper fs-page-2">
                <h2 className="bs-a4-title">FINANCIAL STATEMENT</h2>
                <div className="bs-a4-subtitle">{asAtLabel}</div>

                <div className="bs-a4-section-heading">ASSETS</div>
                <table className="bs-a4-table">
                  <thead>
                    <tr>
                      <th>Particulars</th>
                      <th className="bs-amt-col">Amount (Tk.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bs-subhead">
                      <td>Current Assets</td>
                      <td className="bs-amt-col" />
                    </tr>
                    <tr>
                      <td>Cash at Bank</td>
                      <td className="bs-amt-col">{fmtAmountBDT(cashAtBank)}</td>
                    </tr>
                    <tr>
                      <td>Cash in Hand</td>
                      <td className="bs-amt-col">{fmtAmountBDT(cashInHand)}</td>
                    </tr>
                    <tr>
                      <td>Product Stock</td>
                      <td className="bs-amt-col">{fmtAmountBDT(productStock)}</td>
                    </tr>
                    <tr>
                      <td>Accounts Receivable from Customers</td>
                      <td className="bs-amt-col">{fmtAmountBDT(accountsReceivable)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL CURRENT ASSETS</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalCurrentAssets)}</td>
                    </tr>
                    <tr className="bs-subhead">
                      <td>Non-current Assets</td>
                      <td className="bs-amt-col" />
                    </tr>
                    <tr>
                      <td>Delivery Van</td>
                      <td className="bs-amt-col">{fmtAmountBDT(deliveryVan)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL NON-CURRENT ASSETS</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalNonCurrentAssets)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL ASSETS</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalAssets)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="bs-a4-section-heading">LIABILITIES &amp; EQUITY</div>
                <table className="bs-a4-table">
                  <thead>
                    <tr>
                      <th>Particulars</th>
                      <th className="bs-amt-col">Amount (Tk.)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bs-subhead">
                      <td>Current Liabilities</td>
                      <td className="bs-amt-col" />
                    </tr>
                    <tr>
                      <td>Product Credit Payable to Square</td>
                      <td className="bs-amt-col">{fmtAmountBDT(accountsPayable)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL LIABILITIES</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalLiabilities)}</td>
                    </tr>
                    <tr>
                      <td>Capital &amp; Other Equity (balancing figure)</td>
                      <td className="bs-amt-col">{fmtAmountBDT(capitalAndEquity)}</td>
                    </tr>
                    <tr className="bs-total-row">
                      <td>TOTAL LIABILITIES &amp; EQUITY</td>
                      <td className="bs-amt-col">{fmtAmountBDT(totalLiabilitiesAndEquity)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="bs-a4-note">
                  <strong>Accounting notes:</strong> Customer outstanding is classified as accounts
                  receivable (Tk. {fmtAmountBDT(accountsReceivable)}); product credit from Square is
                  classified as a current liability (Tk. {fmtAmountBDT(accountsPayable)}). Capital
                  &amp; Other Equity is a balancing figure based on the supplied assets and
                  liability figures; it is not a verified capital-account balance. The{' '}
                  {bsNotePeriodLabel} net {bsFyYtdIsProfit ? 'profit' : 'loss'} of Tk.{' '}
                  {fmtAmountBDT(Math.abs(bsFyYtdNetProfit))} (through {bsThroughLabel}) is included
                  within this balancing equity figure and must not be added again.
                </div>

                <div className="bs-a4-signatures">
                  <div className="bs-a4-sig-block">
                    <div className="bs-a4-sig-line">Prepared by</div>
                  </div>
                  <div className="bs-a4-sig-block">
                    <div className="bs-a4-sig-line">Checked by</div>
                  </div>
                  <div className="bs-a4-sig-block">
                    <div className="bs-a4-sig-line">Authorized Signature</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
