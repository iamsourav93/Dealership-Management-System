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

  const [selectedFyStart, setSelectedFyStart] = useState<number>(() => availableFiscalYears[0]);
  const activeFyStart = availableFiscalYears.includes(selectedFyStart)
    ? selectedFyStart
    : availableFiscalYears[0];
  const fyInfo = useMemo(() => getFiscalYearInfo(activeFyStart), [activeFyStart]);

  const defaultInputMonthInFy = useMemo(() => {
    const latestWithData = availableMonths.find((mk) => fyInfo.monthKeys.includes(mk));
    return latestWithData || fyInfo.monthKeys[0];
  }, [availableMonths, fyInfo]);

  const [selectedInputMonth, setSelectedInputMonth] = useState<string>(defaultInputMonthInFy);
  const activeInputMonth = fyInfo.monthKeys.includes(selectedInputMonth)
    ? selectedInputMonth
    : defaultInputMonthInFy;

  const [selectedMonth, setSelectedMonth] = useState(() => availableMonths[0]);
  const activeMonth = availableMonths.includes(selectedMonth) ? selectedMonth : availableMonths[0];

  const [y, m] = activeMonth.split('-').map(Number);
  const lastDayOfMonth = new Date(y, m, 0).getDate();
  const monthFrom = new Date(y, m - 1, 1);
  const monthTo = new Date(y, m, 0, 23, 59, 59);
  const monthName = MONTH_NAMES_FULL[m - 1];
  const asAtLabel = `BALANCE SHEET AS AT ${lastDayOfMonth} ${monthName.toUpperCase()} ${y}`;

  // Full Fiscal Year (July – June) data for Financial Statement -> Income & Expenditure Statement
  const fyData = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    fyInfo.from,
    fyInfo.to,
    investorFunds,
    openingStock,
    displaySlabRows
  );
  const fyManualTotals = sumFiscalYearStatementInputs(statementStore, activeFyStart);

  const savedInputMonth = statementStore.byMonth[activeInputMonth] || {};
  const inputMonthValues: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...savedInputMonth,
  };

  // Balance Sheet month data (AS AT selected month end)
  const d = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    monthFrom,
    monthTo,
    investorFunds,
    openingStock,
    displaySlabRows
  );

  const savedMonth = statementStore.byMonth[activeMonth] || {};
  const monthInputs: MonthlyStatementInputs = {
    ...EMPTY_MONTH_INPUTS,
    ...(statementStore.cashAtBank ? { cashAtBank: statementStore.cashAtBank } : {}),
    ...(statementStore.deliveryVanExtra
      ? { deliveryVanExtra: statementStore.deliveryVanExtra }
      : {}),
    ...savedMonth,
  };

  // Income & Expenditure Statement (Full Fiscal Year: July – June)
  const commissionIncome = fyData.commissionTotal;
  const incentiveIncome = fyData.incentiveTotal;
  const miscIncome = fyManualTotals.miscIncome;
  const totalIncome = commissionIncome + incentiveIncome + miscIncome;

  const productDeliveryCost = fyData.deliveryCostTotal;
  const officeGodownFare = fyManualTotals.officeGodownFare;
  const productReceivedCost = fyManualTotals.productReceivedCost;
  const deliveryVanRepairCost = fyManualTotals.deliveryVanRepairCost;
  const electricityBill = fyManualTotals.electricityBill;
  const internetBill = fyManualTotals.internetBill;
  const conveyance = fyManualTotals.conveyance;
  const miscExpenses = fyData.otherExpenseTotal + fyManualTotals.miscExpenses;
  const salary = fyManualTotals.salary;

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

  // Fiscal Year net profit/loss through the selected Balance Sheet month (for Balance Sheet note)
  const bsFyStartYear = getFiscalYearStartYear(y, m);
  const bsFyInfo = getFiscalYearInfo(bsFyStartYear);
  const bsFyYtdData = computeMonthlyReportData(
    computed,
    proprietors,
    incentiveRows,
    openingCash,
    bsFyInfo.from,
    monthTo,
    investorFunds,
    openingStock,
    displaySlabRows
  );
  const bsFyYtdManual = sumFiscalYearStatementInputs(statementStore, bsFyStartYear, activeMonth);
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

  // Balance Sheet
  const cashAtBank = +monthInputs.cashAtBank || 0;
  const cashInHand = d.cashClosing;
  const productStock = d.productStockClosing;
  const hasProprietorTxUpToMonth = proprietors.some((p) =>
    (p.dueHistory || []).some((h) => {
      const dueDt = h.dueDate ? parseDisplayDate(h.dueDate) : null;
      const colDt = h.dueCollectionDate ? parseDisplayDate(h.dueCollectionDate) : null;
      return (!dueDt && !colDt) || (dueDt && dueDt <= monthTo) || (colDt && colDt <= monthTo);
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
          <button className="btn btn-outline" onClick={() => setTimeout(() => window.print(), 100)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download / Print
          </button>
        </div>
      </div>

      <div className="report-type-tabs">
        <button
          className={`report-type-tab ${reportTab === 'financial' ? 'active' : ''}`}
          onClick={() => setReportTab('financial')}
        >
          Financial Statement
        </button>
        <button
          className={`report-type-tab ${reportTab === 'balancesheet' ? 'active' : ''}`}
          onClick={() => setReportTab('balancesheet')}
        >
          Balance Sheet
        </button>
      </div>

      {reportTab === 'financial' ? (
        <div className="report-month-picker">
          <label htmlFor="report-fy-select">অর্থবছর বেছে নিন (জুলাই – জুন)</label>
          <select
            id="report-fy-select"
            value={String(activeFyStart)}
            onChange={(e) => setSelectedFyStart(Number(e.target.value))}
          >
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
      ) : (
        <div className="report-month-picker">
          <label htmlFor="report-month-select">মাস বেছে নিন</label>
          <select
            id="report-month-select"
            value={activeMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          >
            {availableMonths.map((key) => {
              const [yr, mo] = key.split('-');
              return (
                <option key={key} value={key}>
                  {MONTH_NAMES_FULL[+mo - 1]} {yr}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {reportTab === 'financial' ? (
        <>
          <div className="fs-inputs-card">
            <div className="fs-inputs-head" onClick={() => setInputsOpen((prev) => !prev)}>
              <div>
                <div className="fs-inputs-title">
                  Income &amp; Expenditure Inputs — {fyInfo.shortLabel} ({formatMonthKeyLabel(activeInputMonth)})
                </div>
                <div className="fs-inputs-sub">
                  অর্থবছরের ({fyInfo.shortLabel}) প্রতি মাসের আয় ও খরচ লিখুন — জুলাই থেকে জুন পর্যন্ত ১২ মাসের মোট যোগফল নিচের Statement-এ যুক্ত হবে (প্রিন্টে লুকানো থাকবে)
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
                <div className="report-month-picker" style={{ marginBottom: 14 }}>
                  <label htmlFor="fs-input-month-select">ইনপুটের মাস ({fyInfo.shortLabel})</label>
                  <select
                    id="fs-input-month-select"
                    value={activeInputMonth}
                    onChange={(e) => setSelectedInputMonth(e.target.value)}
                  >
                    {fyInfo.monthKeys.map((mk) => (
                      <option key={mk} value={mk}>
                        {formatMonthKeyLabel(mk)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fs-inputs-grid">
                  <div className="field">
                    <label className="field-label">Miscellaneous Income (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={inputMonthValues.miscIncome}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeInputMonth, { miscIncome: e.target.value })
                      }
                    />
                    {fyManualTotals.miscIncome !== (+inputMonthValues.miscIncome || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.miscIncome)}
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
                        onUpdateStatementMonth(activeInputMonth, {
                          officeGodownFare: e.target.value,
                        })
                      }
                    />
                    {fyManualTotals.officeGodownFare !==
                      (+inputMonthValues.officeGodownFare || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.officeGodownFare)}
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
                        onUpdateStatementMonth(activeInputMonth, {
                          productReceivedCost: e.target.value,
                        })
                      }
                    />
                    {fyManualTotals.productReceivedCost !==
                      (+inputMonthValues.productReceivedCost || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.productReceivedCost)}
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
                        onUpdateStatementMonth(activeInputMonth, {
                          deliveryVanRepairCost: e.target.value,
                        })
                      }
                    />
                    {fyManualTotals.deliveryVanRepairCost !==
                      (+inputMonthValues.deliveryVanRepairCost || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk.{' '}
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
                        onUpdateStatementMonth(activeInputMonth, {
                          electricityBill: e.target.value,
                        })
                      }
                    />
                    {fyManualTotals.electricityBill !==
                      (+inputMonthValues.electricityBill || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.electricityBill)}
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
                        onUpdateStatementMonth(activeInputMonth, { internetBill: e.target.value })
                      }
                    />
                    {fyManualTotals.internetBill !== (+inputMonthValues.internetBill || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.internetBill)}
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
                        onUpdateStatementMonth(activeInputMonth, { conveyance: e.target.value })
                      }
                    />
                    {fyManualTotals.conveyance !== (+inputMonthValues.conveyance || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.conveyance)}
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
                        onUpdateStatementMonth(activeInputMonth, { miscExpenses: e.target.value })
                      }
                    />
                    {(fyData.otherExpenseTotal > 0 ||
                      fyManualTotals.miscExpenses !== (+inputMonthValues.miscExpenses || 0)) && (
                      <div className="fs-input-hint">
                        {fyManualTotals.miscExpenses !== (+inputMonthValues.miscExpenses || 0) &&
                          `Manual FY: Tk. ${fmtAmountBDT(fyManualTotals.miscExpenses)}`}
                        {fyData.otherExpenseTotal > 0 &&
                          `${
                            fyManualTotals.miscExpenses !== (+inputMonthValues.miscExpenses || 0)
                              ? ' · '
                              : ''
                          }+ Ledger Other Expenses (FY): Tk. ${fmtAmountBDT(
                            fyData.otherExpenseTotal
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
                        onUpdateStatementMonth(activeInputMonth, { salary: e.target.value })
                      }
                    />
                    {fyManualTotals.salary !== (+inputMonthValues.salary || 0) && (
                      <div className="fs-input-hint">
                        FY Total (Jul–Jun): Tk. {fmtAmountBDT(fyManualTotals.salary)}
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
              For the Fiscal Year Ended 30 June {fyInfo.endYear} (1 July {fyInfo.startYear} – 30 June{' '}
              {fyInfo.endYear})
            </div>

            <div className="bs-a4-section-heading">INCOME &amp; EXPENDITURE STATEMENT</div>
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
                    NET {isProfit ? 'PROFIT' : 'LOSS'} FOR {fyInfo.shortLabel} (JULY {fyInfo.startYear}{' '}
                    – JUNE {fyInfo.endYear})
                  </td>
                  <td className="bs-amt-col">{fmtAmountBDT(netProfit)}</td>
                </tr>
              </tbody>
            </table>

            <div className="bs-a4-note">
              <strong>
                Net {isProfit ? 'profit' : 'loss'} ({fyInfo.shortLabel}):
              </strong>{' '}
              Tk. {fmtAmountBDT(totalIncome)} total income less Tk. {fmtAmountBDT(totalExpenditure)}{' '}
              total expenditure = Tk. {fmtAmountBDT(netProfit)}.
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
                  onUpdateStatementMonth(activeMonth, { cashAtBank: e.target.value })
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
                  onUpdateStatementMonth(activeMonth, { deliveryVanExtra: e.target.value })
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
              classified as a current liability (Tk. {fmtAmountBDT(accountsPayable)}). Capital &amp;
              Other Equity is a balancing figure based on the supplied assets and liability figures;
              it is not a verified capital-account balance. The {bsFyInfo.shortLabel} net{' '}
              {bsFyYtdIsProfit ? 'profit' : 'loss'} of Tk. {fmtAmountBDT(Math.abs(bsFyYtdNetProfit))}{' '}
              (through {monthName} {y}) is included within this balancing equity figure and must not
              be added again.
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
    </div>
  );
};
