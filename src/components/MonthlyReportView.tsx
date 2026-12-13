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
  MONTH_NAMES_FULL,
  parseDisplayDate,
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
  const [inputsOpen, setInputsOpen] = useState(true);

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    computed.forEach((r) => {
      const d = parseDisplayDate(r.date);
      if (d) keys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    displaySlabRows.forEach((r) => {
      const d = parseDisplayDate(r.date);
      if (d) keys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    });
    keys.add(getCurrentMonthKey());
    return Array.from(keys).sort().reverse();
  }, [computed, displaySlabRows]);

  const [selectedMonth, setSelectedMonth] = useState(() => availableMonths[0]);
  const activeMonth = availableMonths.includes(selectedMonth) ? selectedMonth : availableMonths[0];

  const [y, m] = activeMonth.split('-').map(Number);
  const lastDayOfMonth = new Date(y, m, 0).getDate();
  const monthFrom = new Date(y, m - 1, 1);
  const monthTo = new Date(y, m, 0, 23, 59, 59);
  const monthName = MONTH_NAMES_FULL[m - 1];
  const monthLabel = `${monthName} ${y}`;
  const periodEndedLabel = `For the Month Ended ${lastDayOfMonth} ${monthName} ${y}`;
  const asAtLabel = `BALANCE SHEET AS AT ${lastDayOfMonth} ${monthName.toUpperCase()} ${y}`;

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

  // Income & Expenditure Statement
  const commissionIncome = d.commissionTotal;
  const incentiveIncome = d.incentiveTotal;
  const miscIncome = +monthInputs.miscIncome || 0;
  const totalIncome = commissionIncome + incentiveIncome + miscIncome;

  const productDeliveryCost = d.deliveryCostTotal;
  const officeGodownFare = +monthInputs.officeGodownFare || 0;
  const productReceivedCost = +monthInputs.productReceivedCost || 0;
  const deliveryVanRepairCost = +monthInputs.deliveryVanRepairCost || 0;
  const electricityBill = +monthInputs.electricityBill || 0;
  const internetBill = +monthInputs.internetBill || 0;
  const conveyance = +monthInputs.conveyance || 0;
  const miscExpenses = d.otherExpenseTotal + (+monthInputs.miscExpenses || 0);
  const salary = +monthInputs.salary || 0;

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

      {reportTab === 'financial' ? (
        <>
          <div className="fs-inputs-card">
            <div className="fs-inputs-head" onClick={() => setInputsOpen((prev) => !prev)}>
              <div>
                <div className="fs-inputs-title">Income &amp; Expenditure Inputs — {monthLabel}</div>
                <div className="fs-inputs-sub">
                  মাসিক আয় ও খরচ (ভাড়া, বেতন, বিদ্যুৎ ইত্যাদি) এখানে লিখুন — প্রিন্টে এগুলো লুকানো থাকবে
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
                <div className="fs-inputs-grid">
                  <div className="field">
                    <label className="field-label">Miscellaneous Income (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.miscIncome}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { miscIncome: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Office &amp; Godown Fare (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.officeGodownFare}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { officeGodownFare: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Product Received Cost (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.productReceivedCost}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, {
                          productReceivedCost: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Delivery Van Repairing Cost (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.deliveryVanRepairCost}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, {
                          deliveryVanRepairCost: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Electricity Bill (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.electricityBill}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { electricityBill: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Internet Bill (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.internetBill}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { internetBill: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Conveyance (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.conveyance}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { conveyance: e.target.value })
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Miscellaneous Expenses (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.miscExpenses}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { miscExpenses: e.target.value })
                      }
                    />
                    {d.otherExpenseTotal > 0 && (
                      <div className="fs-input-hint">
                        + Ledger Other Expenses: Tk. {fmtAmountBDT(d.otherExpenseTotal)}
                      </div>
                    )}
                  </div>
                  <div className="field">
                    <label className="field-label">Salary (Tk.)</label>
                    <input
                      type="number"
                      className="num"
                      placeholder="0.00"
                      value={monthInputs.salary}
                      onChange={(e) =>
                        onUpdateStatementMonth(activeMonth, { salary: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bs-paper fs-page-1">
            <h2 className="bs-a4-title">FINANCIAL STATEMENT</h2>
            <div className="bs-a4-subtitle">{periodEndedLabel}</div>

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
                    NET {isProfit ? 'PROFIT' : 'LOSS'} FOR {monthName.toUpperCase()} {y}
                  </td>
                  <td className="bs-amt-col">{fmtAmountBDT(netProfit)}</td>
                </tr>
              </tbody>
            </table>

            <div className="bs-a4-note">
              <strong>Net {isProfit ? 'profit' : 'loss'}:</strong> Tk. {fmtAmountBDT(totalIncome)}{' '}
              total income less Tk. {fmtAmountBDT(totalExpenditure)} total expenditure = Tk.{' '}
              {fmtAmountBDT(netProfit)}.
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
              it is not a verified capital-account balance. The {monthName} net{' '}
              {isProfit ? 'profit' : 'loss'} of Tk. {fmtAmountBDT(Math.abs(netProfit))} is included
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
    </div>
  );
};
