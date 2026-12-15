import React, { useEffect, useRef, useState } from 'react';
import { AppMode, ComputedLedgerRow, InvestorFundEntry, LedgerRow } from '../types/ledger';
import {
  calcRow,
  dateToPickerFormat,
  fmtMoney,
  getApplicableFundsForPreview,
  getPostLedgerFundAdjustments,
  numClass,
  pickerToDisplay,
} from '../utils/ledger';
import { PaginationBar } from './PaginationBar';

interface DailyEntryViewProps {
  appMode: AppMode;
  rows: LedgerRow[];
  computed: ComputedLedgerRow[];
  openingCash: number;
  openingStock: number;
  investorFunds: InvestorFundEntry[];
  onSaveEntry: (entry: LedgerRow, editIndex: number) => void;
  onRequestDelete: (index: number) => void;
  onRequestDiscard: (discardFn: () => void) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

interface EntryFormState {
  datePicker: string;
  date: string;
  C: string;
  Q: string;
  F: string;
  H: string;
  J: string;
  L: string;
  M: string;
  R: string;
  productReceived: string;
  P: string;
}

const EMPTY_FORM: EntryFormState = {
  datePicker: '',
  date: '',
  C: '',
  Q: '',
  F: '',
  H: '',
  J: '',
  L: '',
  M: '',
  R: '',
  productReceived: '',
  P: '',
};

export const DailyEntryView: React.FC<DailyEntryViewProps> = ({
  appMode,
  rows,
  computed,
  openingCash,
  openingStock,
  investorFunds,
  onSaveEntry,
  onRequestDelete,
  onRequestDiscard,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(-1);
  const [form, setForm] = useState<EntryFormState>(EMPTY_FORM);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState(1);

  const formRef = useRef<HTMLDivElement>(null);
  const datePickerRef = useRef<HTMLInputElement>(null);

  const checkStockStartedBefore = (idxLimit: number) => {
    if (openingStock !== 0) return true;
    for (let i = 0; i < idxLimit; i += 1) {
      const r = rows[i];
      if (!r) continue;
      if (+(r.productStock || 0) > 0 || +(r.productReceived || 0) > 0 || +(r.Q || 0) !== 0) return true;
    }
    return false;
  };

  const toLedgerRow = (f: EntryFormState, targetEditIdx = editIndex): LedgerRow => {
    const legacyStock =
      targetEditIdx >= 0 && !checkStockStartedBefore(targetEditIdx)
        ? +(rows[targetEditIdx]?.productStock || 0)
        : 0;
    return {
      date: f.date.trim(),
      C: +f.C || 0,
      Q: +f.Q || 0,
      F: +f.F || 0,
      H: +f.H || 0,
      J: +f.J || 0,
      L: +f.L || 0,
      M: +f.M || 0,
      R: +f.R || 0,
      ...(legacyStock > 0 ? { productStock: legacyStock } : {}),
      productReceived: +f.productReceived || 0,
      P: f.P.trim(),
    };
  };

  const getFormSnapshot = (f: EntryFormState, targetEditIdx = editIndex) =>
    JSON.stringify(toLedgerRow(f, targetEditIdx));

  const openNewForm = () => {
    const initialForm: EntryFormState = { ...EMPTY_FORM };
    setEditIndex(-1);
    setForm(initialForm);
    setFormOpen(true);
    setSnapshot(getFormSnapshot(initialForm, -1));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      datePickerRef.current?.focus();
    }, 20);
  };

  const closeFormImmediate = () => {
    setFormOpen(false);
    setEditIndex(-1);
    setForm(EMPTY_FORM);
    setSnapshot(null);
  };

  const handleCancel = () => {
    if (snapshot !== null && getFormSnapshot(form) !== snapshot) {
      onRequestDiscard(closeFormImmediate);
      return;
    }
    closeFormImmediate();
  };

  const handleEdit = (idx: number) => {
    const r = rows[idx];
    const nextForm: EntryFormState = {
      date: r.date,
      datePicker: dateToPickerFormat(r.date),
      C: String(r.C || 0),
      Q: String(r.Q || 0),
      F: String(r.F || 0),
      H: String(r.H || 0),
      J: String(r.J || 0),
      L: String(r.L || 0),
      M: String(r.M || 0),
      R: String(r.R || 0),
      productReceived: String(r.productReceived || 0),
      P: r.P || '',
    };
    setEditIndex(idx);
    setForm(nextForm);
    setFormOpen(true);
    setSnapshot(getFormSnapshot(nextForm, idx));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  const handleSave = () => {
    const vals = toLedgerRow(form);
    if (!vals.date) {
      onToast('Please enter a date before saving.', 'error');
      return;
    }
    if (editIndex < 0) {
      const dupIdx = rows.findIndex((r) => r.date === vals.date);
      if (dupIdx >= 0) {
        onToast(
          `An entry for ${vals.date} already exists. Please use Edit (✏️) on that row instead of adding a new one.`,
          'error'
        );
        return;
      }
    }
    onSaveEntry(vals, editIndex);
    closeFormImmediate();
  };

  const prevCalc =
    editIndex > 0
      ? computed[editIndex - 1]
      : editIndex === 0
        ? null
        : computed.length > 0
          ? computed[computed.length - 1]
          : null;
  const prevDateStr = prevCalc ? rows[editIndex > 0 ? editIndex - 1 : computed.length - 1]?.date || null : null;
  const extraPreviewFund = getApplicableFundsForPreview(investorFunds, prevDateStr, form.date.trim());
  const stockStartedBeforePreview = checkStockStartedBefore(editIndex >= 0 ? editIndex : rows.length);
  const preview = calcRow(
    toLedgerRow(form),
    prevCalc,
    openingCash,
    extraPreviewFund,
    openingStock,
    stockStartedBeforePreview
  );

  const postLedger = getPostLedgerFundAdjustments(computed, investorFunds, openingCash);
  const currentClosingCash = postLedger.closingCash;
  const lastLedgerRow = computed.length > 0 ? computed[computed.length - 1] : null;

  const q = searchQuery.toLowerCase();
  const filtered = q
    ? computed.filter(
        (r) => r.date.toLowerCase().includes(q) || (r.P || '').toLowerCase().includes(q)
      )
    : computed;
  const matchingTrailingFunds = q
    ? postLedger.trailingFunds.filter((tf) => {
        const label =
          tf.fund.type === 'given'
            ? 'fund provide to ratna traders'
            : 'fund received by investor';
        return (
          tf.fund.date.toLowerCase().includes(q) ||
          (tf.fund.note || '').toLowerCase().includes(q) ||
          label.includes(q)
        );
      })
    : postLedger.trailingFunds;

  const totalItems = filtered.length;
  const effectiveSize = pageSize === 'all' ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * effectiveSize;
  const pageData = pageSize === 'all' ? filtered : filtered.slice(startIdx, startIdx + effectiveSize);
  const showTrailingFundsInTable =
    matchingTrailingFunds.length > 0 && (pageSize === 'all' || safePage === totalPages);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  return (
    <div id="view-entry" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Daily Entry</div>
        </div>
      </div>

      {!formOpen ? (
        <div className="add-trigger" onClick={openNewForm}>
          <div className="add-trigger-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
          <div>
            <div className="add-trigger-title">Add a new entry</div>
            <div className="add-trigger-sub">Record today&apos;s delivery, collection and expenses</div>
          </div>
        </div>
      ) : (
        <div className="ledger-form" ref={formRef}>
          <div className="form-head">
            <div>
              <div className="form-head-title">
                {editIndex >= 0 ? `Editing entry — ${form.date}` : 'New daily entry'}
              </div>
              <div className="form-head-sub">Only the fields below need your input</div>
            </div>
            <button className="form-close-btn" onClick={handleCancel} title="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="form-grid">
            <div className="field">
              <label className="field-label">Date</label>
              <input
                ref={datePickerRef}
                type="date"
                value={form.datePicker}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    datePicker: val,
                    date: val ? pickerToDisplay(val) : '',
                  }));
                }}
              />
              <div className="date-hint">
                {form.date ? `Saved as: ${form.date}` : 'Format: dd/mm/yyyy'}
              </div>
            </div>

            {(
              [
                ['C', 'Product delivered'],
                ['productReceived', 'Product Received'],
                ['Q', 'Product Adjustment'],
                ['F', 'Due collection'],
                ['H', 'Delivery cost'],
                ['J', "Today's due"],
                ['L', 'Sent to Square'],
                ['M', 'Other expenses'],
                ['R', 'Asset'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="field">
                <label className="field-label">{label}</label>
                <div className="input-with-icon">
                  <span className="currency-prefix">৳</span>
                  <input
                    type="number"
                    min={key === 'Q' ? undefined : '0'}
                    className="num"
                    placeholder="0"
                    value={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  />
                </div>
              </div>
            ))}

            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="field-label">Remarks</label>
              <input
                type="text"
                placeholder="Optional note — e.g. chair purchase"
                value={form.P}
                onChange={(e) => setForm((prev) => ({ ...prev, P: e.target.value }))}
              />
            </div>
          </div>

          <div className="preview-strip">
            <div className="preview-strip-label">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              Calculated automatically
            </div>
            <div className="preview-grid">
              <div>
                <div className="preview-item-label">Collection target</div>
                <div className="preview-item-val">{fmtMoney(preview.D)}</div>
              </div>
              <div>
                <div className="preview-item-label">Delivered collection</div>
                <div className={`preview-item-val ${preview.E < 0 ? 'neg' : ''}`}>
                  {fmtMoney(preview.E)}
                </div>
              </div>
              <div>
                <div className="preview-item-label">Total collection</div>
                <div className="preview-item-val">{fmtMoney(preview.G)}</div>
              </div>
              <div>
                <div className="preview-item-label">Market cash</div>
                <div className={`preview-item-val ${preview.I < 0 ? 'neg' : ''}`}>
                  {fmtMoney(preview.I)}
                </div>
              </div>
              <div>
                <div className="preview-item-label">Due to date</div>
                <div className="preview-item-val">{fmtMoney(preview.K)}</div>
              </div>
              <div>
                <div className="preview-item-label">Commission Received (4.4%)</div>
                <div className="preview-item-val">{fmtMoney(preview.N)}</div>
              </div>
              <div>
                <div className="preview-item-label">Cash in hand</div>
                <div className={`preview-item-val ${preview.O < 0 ? 'neg' : ''}`}>
                  {fmtMoney(preview.O)}
                </div>
              </div>
              <div>
                <div className="preview-item-label">Total/Current Product Stock</div>
                <div className={`preview-item-val ${preview.currentProductStock < 0 ? 'neg' : ''}`}>
                  {fmtMoney(preview.currentProductStock)}
                </div>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button className="btn btn-ghost-dark" onClick={handleCancel}>
              Cancel
            </button>
            <button className="btn btn-success" onClick={handleSave}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Save entry
            </button>
          </div>
        </div>
      )}

      <div className="sec-head">
        <div className="sec-title-group">
          <div className="sec-title">All entries</div>
          <div className="entries-pagesize">
            <label htmlFor="entry-pagesize-select">Show</label>
            <select
              id="entry-pagesize-select"
              value={String(pageSize)}
              onChange={(e) => {
                const v = e.target.value;
                setPageSize(v === 'all' ? 'all' : +v || 10);
                setCurrentPage(1);
              }}
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="all">All</option>
            </select>
            <label htmlFor="entry-pagesize-select">entries</label>
          </div>
        </div>
        <div className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search date or remarks…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <div className="ledger-cash-banner">
        <div className="ledger-cash-item">
          <span className="ledger-cash-label">Current Closing Cash</span>
          <span className={`ledger-cash-val ${numClass(currentClosingCash)}`}>
            {fmtMoney(currentClosingCash)}
          </span>
        </div>
        {lastLedgerRow && (
          <>
            <div className="ledger-cash-item">
              <span className="ledger-cash-label">Closing Due</span>
              <span className="ledger-cash-val">{fmtMoney(lastLedgerRow.K)}</span>
            </div>
            <div className="ledger-cash-item">
              <span className="ledger-cash-label">Current Product Stock</span>
              <span className={`ledger-cash-val ${numClass(lastLedgerRow.currentProductStock)}`}>
                {fmtMoney(lastLedgerRow.currentProductStock)}
              </span>
            </div>
          </>
        )}
        {postLedger.trailingFunds.length > 0 && (
          <div className="ledger-cash-note">
            Accounts থেকে পোস্টকৃত {postLedger.trailingFunds.length}টি Investor Fund এন্ট্রিসহ আপডেটেড (Overview ও Accounts-এর সাথে সামঞ্জস্যপূর্ণ)।
          </div>
        )}
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="history-table">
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
                <th className="left" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {pageData.map((r) => {
                const realIdx = computed.indexOf(r);
                return (
                  <tr key={`${r.date}-${realIdx}`}>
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
                    <td className="left cell-actions">
                      <div className="row-actions">
                        <button
                          className="action-btn edit"
                          onClick={() => handleEdit(realIdx)}
                          title="Edit"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                        {appMode === 'owner' && (
                          <button
                            className="action-btn del"
                            onClick={() => onRequestDelete(realIdx)}
                            title="Delete"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14H6L5 6" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {showTrailingFundsInTable &&
                matchingTrailingFunds.map((tf) => {
                  const isGiven = tf.fund.type === 'given';
                  const title = isGiven
                    ? 'Fund Provide to Ratna Traders'
                    : 'Fund Received by Investor';
                  const amtText = `${tf.signedAmount >= 0 ? '+' : '−'}${fmtMoney(
                    Math.abs(tf.signedAmount)
                  )}`;
                  return (
                    <tr key={`trailing-fund-${tf.fund.id}`} className="fund-adj-row">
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
                      <td className="left cell-actions" style={{ color: 'var(--text-faint)' }}>
                        —
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <PaginationBar
          totalItems={totalItems}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      </div>
    </div>
  );
};
