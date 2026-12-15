import React, { useRef, useState } from 'react';
import { ComputedLedgerRow, InvestorFundEntry } from '../types/ledger';
import {
  fmtMoney,
  getPostLedgerFundAdjustments,
  numClass,
  openNativeDatePicker,
  parseDisplayDate,
  pickerToDisplay,
} from '../utils/ledger';

interface FullLedgerViewProps {
  computed: ComputedLedgerRow[];
  openingCash: number;
  investorFunds: InvestorFundEntry[];
}

export const FullLedgerView: React.FC<FullLedgerViewProps> = ({
  computed,
  openingCash,
  investorFunds,
}) => {
  const [fromVal, setFromVal] = useState('');
  const [toVal, setToVal] = useState('');

  const fromRef = useRef<HTMLInputElement>(null);
  const toRef = useRef<HTMLInputElement>(null);

  const from = fromVal ? new Date(`${fromVal}T00:00:00`) : null;
  const to = toVal ? new Date(`${toVal}T23:59:59`) : null;
  const hasFilter = !!(from || to);

  const {
    filteredLedger: filtered,
    trailingFunds,
    closingCash,
  } = getPostLedgerFundAdjustments(computed, investorFunds, openingCash, from, to);

  const hasActivity = filtered.length > 0 || trailingFunds.length > 0;

  const totals = {
    C: filtered.reduce((s, r) => s + (+(r.C || 0)), 0),
    productReceived: filtered.reduce((s, r) => s + (+(r.productReceived || 0)), 0),
    Q: filtered.reduce((s, r) => s + (+(r.Q || 0)), 0),
    F: filtered.reduce((s, r) => s + (+(r.F || 0)), 0),
    G: filtered.reduce((s, r) => s + r.G, 0),
    H: filtered.reduce((s, r) => s + (+(r.H || 0)), 0),
    I: filtered.reduce((s, r) => s + r.I, 0),
    J: filtered.reduce((s, r) => s + (+(r.J || 0)), 0),
    L: filtered.reduce((s, r) => s + (+(r.L || 0)), 0),
    M: filtered.reduce((s, r) => s + (+(r.M || 0)), 0),
    R: filtered.reduce((s, r) => s + (+(r.R || 0)), 0),
    N: filtered.reduce((s, r) => s + (r.N || 0), 0),
  };
  const last = filtered[filtered.length - 1];

  return (
    <div id="view-report" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Full Ledger</div>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-outline" onClick={() => setTimeout(() => window.print(), 100)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Print
          </button>
        </div>
      </div>

      <div className="date-filter-bar">
        <div className="date-filter-group">
          <label className="date-filter-label">From</label>
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(fromRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(fromVal)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={fromRef}
              type="date"
              className="date-native-input"
              value={fromVal}
              onChange={(e) => setFromVal(e.target.value)}
            />
          </div>
        </div>
        <div className="date-filter-group">
          <label className="date-filter-label">To</label>
          <div className="date-input-wrap" onClick={() => openNativeDatePicker(toRef.current)}>
            <input
              type="text"
              className="date-display-input"
              value={pickerToDisplay(toVal)}
              placeholder="dd/mm/yyyy"
              readOnly
            />
            <input
              ref={toRef}
              type="date"
              className="date-native-input"
              value={toVal}
              onChange={(e) => setToVal(e.target.value)}
            />
          </div>
        </div>
        {hasFilter && (
          <button
            className="btn btn-outline"
            onClick={() => {
              setFromVal('');
              setToVal('');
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
          {hasFilter ? `Showing ${filtered.length} of ${computed.length} entries` : 'Showing all entries'}
        </div>
      </div>

      <div className="ledger-cash-banner">
        <div className="ledger-cash-item">
          <span className="ledger-cash-label">Closing Cash</span>
          <span className={`ledger-cash-val ${numClass(closingCash)}`}>{fmtMoney(closingCash)}</span>
        </div>
        {last && (
          <>
            <div className="ledger-cash-item">
              <span className="ledger-cash-label">Closing Due</span>
              <span className="ledger-cash-val">{fmtMoney(last.K)}</span>
            </div>
            <div className="ledger-cash-item">
              <span className="ledger-cash-label">Total/Current Product Stock</span>
              <span className={`ledger-cash-val ${numClass(last.currentProductStock)}`}>
                {fmtMoney(last.currentProductStock)}
              </span>
            </div>
          </>
        )}
        {trailingFunds.length > 0 && (
          <div className="ledger-cash-note">
            Accounts থেকে পোস্টকৃত {trailingFunds.length}টি Investor Fund এন্ট্রিসহ আপডেটেড (Overview ও Accounts-এর সাথে সামঞ্জস্যপূর্ণ)।
          </div>
        )}
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table id="report-table" className="history-table">
            <thead>
              <tr>
                <th className="left">Date</th>
                <th>Product Delivered</th>
                <th>Product Received</th>
                <th>Product Adjustment</th>
                <th className="calc-col">Total/Current Product Stock</th>
                <th className="calc-col">Collection Target</th>
                <th className="calc-col">Delivered Collection</th>
                <th>Due Recovered</th>
                <th className="calc-col">Day&apos;s Collection</th>
                <th>Delivery Cost</th>
                <th className="calc-col">Net Market Cash</th>
                <th>New Due Added</th>
                <th className="calc-col">Closing Due</th>
                <th>Paid to Square</th>
                <th>Other Expenses</th>
                <th>Asset</th>
                <th className="calc-col">
                  Commission Received
                  <br />
                  <span style={{ fontSize: '9.5px', opacity: 0.6, fontWeight: 400 }}>
                    4.4% of delivered
                  </span>
                </th>
                <th className="calc-col">Closing Cash</th>
                <th className="left" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                  Remarks
                </th>
              </tr>
            </thead>
            <tbody>
              {!hasActivity ? (
                <tr>
                  <td
                    colSpan={19}
                    style={{
                      textAlign: 'center',
                      padding: 28,
                      color: 'var(--text-faint)',
                      fontStyle: 'italic',
                    }}
                  >
                    No entries in this date range.
                  </td>
                </tr>
              ) : (
                <>
                  {filtered.map((r, idx) => (
                    <tr key={`${r.date}-${idx}`}>
                      <td className="left cell-date">{r.date}</td>
                      <td className="cell-num">{fmtMoney(r.C)}</td>
                      <td className="cell-num">{fmtMoney(r.productReceived || 0)}</td>
                      <td className="cell-num">{fmtMoney(r.Q)}</td>
                      <td className={`calc-cell ${numClass(r.currentProductStock)}`}>
                        {fmtMoney(r.currentProductStock)}
                      </td>
                      <td className="calc-cell">{fmtMoney(r.D)}</td>
                      <td className="calc-cell">{fmtMoney(r.E)}</td>
                      <td className="cell-num">{fmtMoney(r.F)}</td>
                      <td className="calc-cell">{fmtMoney(r.G)}</td>
                      <td className="cell-num">{fmtMoney(r.H)}</td>
                      <td className="calc-cell">{fmtMoney(r.I)}</td>
                      <td className="cell-num">{fmtMoney(r.J)}</td>
                      <td className="calc-cell">{fmtMoney(r.K)}</td>
                      <td className="cell-num">{fmtMoney(r.L)}</td>
                      <td className="cell-num">{fmtMoney(r.M)}</td>
                      <td className="cell-num">{fmtMoney(r.R)}</td>
                      <td className="calc-cell">{fmtMoney(r.N)}</td>
                      <td className={`calc-cell ${numClass(r.O)}`}>{fmtMoney(r.O)}</td>
                      <td className="left cell-remarks">{r.P || ''}</td>
                    </tr>
                  ))}
                  {trailingFunds.map((tf) => {
                    const isGiven = tf.fund.type === 'given';
                    const title = isGiven
                      ? 'Fund Provide to Ratna Traders'
                      : 'Fund Received by Investor';
                    const amtText = `${tf.signedAmount >= 0 ? '+' : '−'}${fmtMoney(
                      Math.abs(tf.signedAmount)
                    )}`;
                    return (
                      <tr key={`full-trailing-fund-${tf.fund.id}`} className="fund-adj-row">
                        <td className="left cell-date">{tf.fund.date}</td>
                        <td colSpan={16} className="fund-adj-desc">
                          <span className="fund-adj-tag">Accounts Fund</span>
                          <span>{title}</span>
                          <strong className={tf.signedAmount >= 0 ? 'pos' : 'neg'}>
                            ({amtText})
                          </strong>
                        </td>
                        <td className={`calc-cell ${numClass(tf.runningClosingCash)}`}>
                          {fmtMoney(tf.runningClosingCash)}
                        </td>
                        <td className="left cell-remarks">
                          {tf.fund.note || 'Posted in Accounts'}
                        </td>
                      </tr>
                    );
                  })}
                </>
              )}
            </tbody>
            {hasActivity && (
              <tfoot>
                <tr style={{ background: 'var(--ink)' }}>
                  <td className="left" style={{ color: 'white', fontWeight: 700 }}>
                    Total
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.C)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.productReceived)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.Q)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(last?.currentProductStock || 0)}
                  </td>
                  <td className="cell-num" style={{ color: 'rgba(255,255,255,.5)' }}>
                    —
                  </td>
                  <td className="cell-num" style={{ color: 'rgba(255,255,255,.5)' }}>
                    —
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.F)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.G)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.H)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.I)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.J)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(last?.K || 0)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.L)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.M)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.R)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totals.N)}
                  </td>
                  <td className="cell-num" style={{ color: 'white', fontWeight: 700 }}>
                    {fmtMoney(closingCash)}
                  </td>
                  <td style={{ color: 'white' }} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
