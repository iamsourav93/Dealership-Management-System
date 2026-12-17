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
  MONTH_NAMES_FULL,
  parseDisplayDate,
  sumFiscalYearStatementInputs,
} from '../utils/ledger';

type StatementTab = 'financial' | 'balancesheet';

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

  const allReportMonths = useMemo(() => {
    const keys = new Set<string>(availableMonths);
    availableFiscalYears.forEach((fyStart) => {
      getFiscalYearInfo(fyStart).monthKeys.forEach((mk) => keys.add(mk));
    });
    return Array.from(keys).sort().reverse();
  }, [availableMonths, availableFiscalYears]);

  const [selectedFyStart, setSelectedFyStart] = useState<number>(() => availableFiscalYears[0]);
  const activeFyStart = availableFiscalYears.includes(selectedFyStart)
    ? selectedFyStart
    : availableFiscalYears[0];
  const fyInfo = useMemo(() => getFiscalYearInfo(activeFyStart), [activeFyStart]);

  const [incomeMode, setIncomeMode] = useState<'fy' | 'month'>('fy');
  const isIncomeMonthly = incomeMode === 'month';

  const [selectedIncomeMonth, setSelectedIncomeMonth] = useState<string>(() => availableMonths[0]);
  const activeIncomeMonth = allReportMonths.includes(selectedIncomeMonth)
    ? selectedIncomeMonth
    : availableMonths[0];

  const defaultInputMonthInFy = useMemo(() => {
    const latestWithData = availableMonths.find((mk) => fyInfo.monthKeys.includes(mk));
    return latestWithData || fyInfo.monthKeys[0];
  }, [availableMonths, fyInfo]);

  const [selectedInputMonth, setSelectedInputMonth] = useState<string>(defaultInputMonthInFy);
  const activeInputMonth = fyInfo.monthKeys.includes(selectedInputMonth)
    ? selectedInputMonth
    : defaultInputMonthInFy;
  const effectiveInputMonth = isIncomeMonthly ? activeIncomeMonth : activeInputMonth;

  const [selectedBsFyStart, setSelectedBsFyStart] = useState<number>(() => availableFiscalYears[0]);
  const activeBsFyStart = availableFiscalYears.includes(selectedBsFyStart)
    ? selectedBsFyStart
    : availableFiscalYears[0];
  const bsSelectedFyInfo = useMemo(() => getFiscalYearInfo(activeBsFyStart), [activeBsFyStart]);

  const [bsMode, setBsMode] = useState<'fy' | 'month'>('month');
  const isBsFyMode = bsMode === 'fy';

  const [selectedBsMonth, setSelectedBsMonth] = useState<string>(() => availableMonths[0]);
  const activeBsMonth = allReportMonths.includes(selectedBsMonth)
    ? selectedBsMonth
    : availableMonths[0];

  const bsTargetMonthKey = isBsFyMode ? `${bsSelectedFyInfo.endYear}-06` : activeBsMonth;
  const [bsY, bsM] = bsTargetMonthKey.split('-').map(Number);
  const bsEffectiveFyStart = isBsFyMode ? activeBsFyStart : getFiscalYearStartYear(bsY, bsM);
  const bsFyInfo = useMemo(() => getFiscalYearInfo(bsEffectiveFyStart), [bsEffectiveFyStart]);
  const bsLastDay = new Date(bsY, bsM, 0).getDate();
  const bsMonthName = MONTH_NAMES_FULL[bsM - 1];
  const bsFrom = isBsFyMode ? bsSelectedFyInfo.from : new Date(bsY, bsM - 1, 1);
  const bsTo = isBsFyMode ? bsSelectedFyInfo.to : new Date(bsY, bsM, 0, 23, 59, 59);
  const asAtLabel = isBsFyMode
    ? `BALANCE SHEET AS AT 30 JUNE ${bsSelectedFyInfo.endYear}`
    : `BALANCE SHEET AS AT ${bsLastDay} ${bsMonthName.toUpperCase()} ${bsY}`;

  // Income & Expenditure Statement period range (Full Fiscal Year OR Selected Month)
  const [incY, incM] = (isIncomeMonthly ? activeIncomeMonth : `${fyInfo.endYear}-06`)
    .split('-')
    .map(Number);
  const incLastDay = new Date(incY, incM, 0).getDate();
  const incMonthName = MONTH_NAMES_FULL[incM - 1];
  const incFrom = isIncomeMonthly ? new Date(incY, incM - 1, 1) : fyInfo.from;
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

  const savedInputMonth = statementStore.byMonth[effectiveInputMonth] || {};
  const inputMonthValues: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...savedInputMonth,
  };

  // Balance Sheet data (AS AT selected month end or 30 June of selected FY)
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
  const latestFyField = (field: 'cashAtBank' | 'deliveryVanExtra'): string => {
    for (let i = bsFyInfo.monthKeys.length - 1; i >= 0; i -= 1) {
      const val = statementStore.byMonth[bsFyInfo.monthKeys[i]]?.[field];
      if (val !== undefined && val !== '') return val;
    }
    return statementStore[field] || '';
  };
  const monthInputs: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...(isBsFyMode
      ? {
          cashAtBank:
            savedBsMonth.cashAtBank !== undefined
              ? savedBsMonth.cashAtBank
              : latestFyField('cashAtBank'),
          deliveryVanExtra:
            savedBsMonth.deliveryVanExtra !== undefined
              ? savedBsMonth.deliveryVanExtra
              : latestFyField('deliveryVanExtra'),
        }
      : {
          ...(statementStore.cashAtBank ? { cashAtBank: statementStore.cashAtBank } : {}),
          ...(statementStore.deliveryVanExtra
            ? { deliveryVanExtra: statementStore.deliveryVanExtra }
            : {}),
          ...savedBsMonth,
        }),
  };

  // Income & Expenditure Statement figures (Full Fiscal Year OR Selected Month)
  const commissionIncome = periodData.commissionTotal;
  const incentiveIncome = periodData.incentiveTotal;
  const miscIncome = isIncomeMonthly
    ? +(inputMonthValues.miscIncome || 0)
    : fyManualTotals.miscIncome;
  const totalIncome = commissionIncome + incentiveIncome + miscIncome;

  const productDeliveryCost = periodData.deliveryCostTotal;
  const officeGodownFare = isIncomeMonthly
    ? +(inputMonthValues.officeGodownFare || 0)
    : fyManualTotals.officeGodownFare;
  const productReceivedCost = isIncomeMonthly
    ? +(inputMonthValues.productReceivedCost || 0)
    : fyManualTotals.productReceivedCost;
  const deliveryVanRepairCost = isIncomeMonthly
    ? +(inputMonthValues.deliveryVanRepairCost || 0)
    : fyManualTotals.deliveryVanRepairCost;
  const electricityBill = isIncomeMonthly
    ? +(inputMonthValues.electricityBill || 0)
    : fyManualTotals.electricityBill;
  const internetBill = isIncomeMonthly
    ? +(inputMonthValues.internetBill || 0)
    : fyManualTotals.internetBill;
  const conveyance = isIncomeMonthly
    ? +(inputMonthValues.conveyance || 0)
    : fyManualTotals.conveyance;
  const miscExpenses =
    periodData.otherExpenseTotal +
    (isIncomeMonthly ? +(inputMonthValues.miscExpenses || 0) : fyManualTotals.miscExpenses);
  const salary = isIncomeMonthly ? +(inputMonthValues.salary || 0) : fyManualTotals.salary;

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

  // Fiscal Year net profit/loss through the selected Balance Sheet point (for Balance Sheet note)
  const bsFyYtdData = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    bsFyInfo.from,
    bsTo,
    investorFunds,
    openingStock,
    displaySlabRows
  );
  const bsFyYtdManual = sumFiscalYearStatementInputs(
    statementStore,
    bsEffectiveFyStart,
    bsTargetMonthKey
  );
  const bsFyYtdIncome =
    bsFyYtdData.commissionTotal + bsFyYtdData.incentiveTotal + bsFyYtdManual.miscIncome;
  const bsFyYtdExpenditure =
    bsFyYtdData.deliveryCostTotal +
    bsFyYtdManual.officeGodownFare +
    bsFyYtdManual.productReceivedCost +
    bsFyYtdManual.deliveryVanRepairCost +
    bsFyYtdManual.electricityBill +
    bsFyYtdManual.internetBill +
    bsFyYtdManual.conveyance +
    bsFyYtdData.otherExpenseTotal +
    bsFyYtdManual.miscExpenses +
    bsFyYtdManual.salary;
  const bsFyYtdNetProfit = bsFyYtdIncome - bsFyYtdExpenditure;
  const bsFyYtdIsProfit = bsFyYtdNetProfit >= 0;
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
                  value={incomeMode === 'fy' ? String(activeFyStart) : ''}
                  onFocus={() => setIncomeMode('fy')}
                  onChange={(e) => {
                    setSelectedFyStart(Number(e.target.value));
                    setIncomeMode('fy');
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
                <select
                  id="report-income-month-select"
                  aria-label="মাস বেছে নিন"
                  value={incomeMode === 'month' ? activeIncomeMonth : ''}
                  onFocus={() => setIncomeMode('month')}
                  onChange={(e) => {
                    setSelectedIncomeMonth(e.target.value);
                    setIncomeMode('month');
                  }}
                >
                  {incomeMode === 'fy' && (
                    <option value="" disabled hidden>
                      —
                    </option>
                  )}
                  {allReportMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {formatMonthKeyLabel(mk)}
                    </option>
                  ))}
                </select>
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
                  value={bsMode === 'fy' ? String(activeBsFyStart) : ''}
                  onFocus={() => setBsMode('fy')}
                  onChange={(e) => {
                    setSelectedBsFyStart(Number(e.target.value));
                    setBsMode('fy');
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
                <select
                  id="report-month-select"
                  aria-label="মাস বেছে নিন"
                  value={bsMode === 'month' ? activeBsMonth : ''}
                  onFocus={() => setBsMode('month')}
                  onChange={(e) => {
                    setSelectedBsMonth(e.target.value);
                    setBsMode('month');
                  }}
                >
                  {bsMode === 'fy' && (
                    <option value="" disabled hidden>
                      —
                    </option>
                  )}
                  {allReportMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {formatMonthKeyLabel(mk)}
                    </option>
                  ))}
                </select>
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
                      {isIncomeMonthly
                        ? formatMonthKeyLabel(activeIncomeMonth)
                        : `${fyInfo.label} (${formatMonthKeyLabel(effectiveInputMonth)})`}
                    </div>
                    <div className="fs-inputs-sub">
                      {isIncomeMonthly
                        ? `${formatMonthKeyLabel(activeIncomeMonth)} মাসের আয় ও খরচ লিখুন — নিচের Statement-এ যুক্ত হবে (প্রিন্টে লুকানো থাকবে)`
                        : `অর্থবছরের (${fyInfo.label}) প্রতি মাসের আয় ও খরচ লিখুন — ১২ মাসের মোট যোগফল নিচের Statement-এ যুক্ত হবে (প্রিন্টে লুকানো থাকবে)`}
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
                    {!isIncomeMonthly && (
                      <div className="report-month-picker" style={{ marginBottom: 14 }}>
                        <label htmlFor="fs-input-month-select">ইনপুটের মাস ({fyInfo.label})</label>
                        <select
                          id="fs-input-month-select"
                          value={effectiveInputMonth}
                          onChange={(e) => setSelectedInputMonth(e.target.value)}
                        >
                          {fyInfo.monthKeys.map((mk) => (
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
                        {!isIncomeMonthly &&
                          fyManualTotals.miscIncome !== (+inputMonthValues.miscIncome || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk. {fmtAmountBDT(fyManualTotals.miscIncome)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.officeGodownFare !==
                            (+inputMonthValues.officeGodownFare || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk.{' '}
                              {fmtAmountBDT(fyManualTotals.officeGodownFare)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.productReceivedCost !==
                            (+inputMonthValues.productReceivedCost || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk.{' '}
                              {fmtAmountBDT(fyManualTotals.productReceivedCost)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.deliveryVanRepairCost !==
                            (+inputMonthValues.deliveryVanRepairCost || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk.{' '}
                              {fmtAmountBDT(fyManualTotals.deliveryVanRepairCost)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.electricityBill !==
                            (+inputMonthValues.electricityBill || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk.{' '}
                              {fmtAmountBDT(fyManualTotals.electricityBill)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.internetBill !==
                            (+inputMonthValues.internetBill || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk.{' '}
                              {fmtAmountBDT(fyManualTotals.internetBill)}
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
                        {!isIncomeMonthly &&
                          fyManualTotals.conveyance !== (+inputMonthValues.conveyance || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk. {fmtAmountBDT(fyManualTotals.conveyance)}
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
                          (!isIncomeMonthly &&
                            fyManualTotals.miscExpenses !==
                              (+inputMonthValues.miscExpenses || 0))) && (
                          <div className="fs-input-hint">
                            {!isIncomeMonthly &&
                              fyManualTotals.miscExpenses !==
                                (+inputMonthValues.miscExpenses || 0) &&
                              `Manual Total: Tk. ${fmtAmountBDT(fyManualTotals.miscExpenses)}`}
                            {periodData.otherExpenseTotal > 0 &&
                              `${
                                !isIncomeMonthly &&
                                fyManualTotals.miscExpenses !==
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
                        {!isIncomeMonthly &&
                          fyManualTotals.salary !== (+inputMonthValues.salary || 0) && (
                            <div className="fs-input-hint">
                              Total ({fyInfo.label}): Tk. {fmtAmountBDT(fyManualTotals.salary)}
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
                    ? `For the Month Ended ${incLastDay} ${incMonthName} ${incY} (1 ${incMonthName} ${incY} – ${incLastDay} ${incMonthName} ${incY})`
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
                          ? `NET ${isProfit ? 'PROFIT' : 'LOSS'} FOR ${incMonthName.toUpperCase()} ${incY}`
                          : `NET ${isProfit ? 'PROFIT' : 'LOSS'} FOR JULY ${fyInfo.startYear} - JUNE ${fyInfo.endYear}`}
                      </td>
                      <td className="bs-amt-col">{fmtAmountBDT(netProfit)}</td>
                    </tr>
                  </tbody>
                </table>

                <div className="bs-a4-note">
                  <strong>
                    Net {isProfit ? 'profit' : 'loss'} (
                    {isIncomeMonthly ? `${incMonthName} ${incY}` : fyInfo.label}):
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
                  {bsFyInfo.label} net {bsFyYtdIsProfit ? 'profit' : 'loss'} of Tk.{' '}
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
