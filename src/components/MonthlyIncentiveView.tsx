import React, { useRef, useState } from 'react';
import { AppMode, IncentiveRow } from '../types/ledger';
import {
  dateToPickerFormat,
  fmtMoney,
  formatIncentiveMonth,
  openNativeDatePicker,
  pickerToDisplay,
} from '../utils/ledger';

interface MonthlyIncentiveViewProps {
  appMode: AppMode;
  todayDisplayLabel: string;
  incentiveRows: IncentiveRow[];
  onSaveIncentive: (entry: IncentiveRow, editIndex: number) => void;
  onDeleteIncentive: (index: number) => void;
  onRequestDiscard: (discardFn: () => void) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

export const MonthlyIncentiveView: React.FC<MonthlyIncentiveViewProps> = ({
  appMode,
  todayDisplayLabel,
  incentiveRows,
  onSaveIncentive,
  onDeleteIncentive,
  onRequestDiscard,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(-1);
  const [datePicker, setDatePicker] = useState('');
  const [month, setMonth] = useState('');
  const [inMarket, setInMarket] = useState('');
  const [collection, setCollection] = useState('');
  const [bonus, setBonus] = useState('');
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const formRef = useRef<HTMLDivElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const buildRow = (
    dp = datePicker,
    m = month,
    im = inMarket,
    c = collection,
    b = bonus
  ): IncentiveRow => ({
    date: dp ? pickerToDisplay(dp) : '',
    month: m,
    inMarket: +im || 0,
    collection: +c || 0,
    bonus: +b || 0,
  });

  const buildSnapshot = (dp = datePicker, m = month, im = inMarket, c = collection, b = bonus) =>
    JSON.stringify(buildRow(dp, m, im, c, b));

  const resetForm = () => {
    setEditIndex(-1);
    setDatePicker('');
    setMonth('');
    setInMarket('');
    setCollection('');
    setBonus('');
    setSnapshot(null);
  };

  const openNewForm = () => {
    resetForm();
    setFormOpen(true);
    setSnapshot(buildSnapshot('', '', '', '', ''));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  const closeFormImmediate = () => {
    setFormOpen(false);
    resetForm();
  };

  const handleCancel = () => {
    if (snapshot !== null && buildSnapshot() !== snapshot) {
      onRequestDiscard(closeFormImmediate);
      return;
    }
    closeFormImmediate();
  };

  const handleEdit = (idx: number) => {
    const r = incentiveRows[idx];
    const dp = dateToPickerFormat(r.date);
    const m = r.month || '';
    const im = String(r.inMarket || 0);
    const c = String(r.collection || 0);
    const b = String(r.bonus || 0);
    setEditIndex(idx);
    setDatePicker(dp);
    setMonth(m);
    setInMarket(im);
    setCollection(c);
    setBonus(b);
    setFormOpen(true);
    setSnapshot(buildSnapshot(dp, m, im, c, b));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  const handleSave = () => {
    const vals = buildRow();
    if (!vals.date) {
      onToast('Please select an entry date before saving.', 'error');
      return;
    }
    if (!vals.month) {
      onToast('Please select the month this incentive is for.', 'error');
      return;
    }
    onSaveIncentive(vals, editIndex);
    closeFormImmediate();
  };

  const grandTotal = incentiveRows.reduce(
    (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
    0
  );

  const q = searchQuery.toLowerCase();
  const filtered = q
    ? incentiveRows.filter(
        (r) =>
          (r.date || '').toLowerCase().includes(q) ||
          formatIncentiveMonth(r.month).toLowerCase().includes(q)
      )
    : incentiveRows;

  const shownInMarket = filtered.reduce((s, r) => s + (+(r.inMarket || 0)), 0);
  const shownCollection = filtered.reduce((s, r) => s + (+(r.collection || 0)), 0);
  const shownBonus = filtered.reduce((s, r) => s + (+(r.bonus || 0)), 0);
  const shownTotal = shownInMarket + shownCollection + shownBonus;

  return (
    <div id="view-incentive" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Monthly Incentive</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
      </div>

      <div className="hero">
        <div className="hero-row">
          <div>
            <div className="hero-label">Total incentive</div>
            <div className="hero-value" style={{ fontSize: 38 }}>
              <span className="currency">৳</span>
              {grandTotal.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-label">Entries logged</div>
              <div className="hero-stat-val">{incentiveRows.length}</div>
            </div>
          </div>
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
            <div className="add-trigger-title">Add a new incentive entry</div>
            <div className="add-trigger-sub">
              Record in-market incentive, collection incentive and bonus
            </div>
          </div>
        </div>
      ) : (
        <div className="ledger-form" ref={formRef}>
          <div className="form-head">
            <div>
              <div className="form-head-title">
                {editIndex >= 0
                  ? `Editing entry — ${formatIncentiveMonth(month) || pickerToDisplay(datePicker)}`
                  : 'New incentive entry'}
              </div>
              <div className="form-head-sub">
                Fill in the date and incentive amounts for this entry
              </div>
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
              <label className="field-label">Entry Date</label>
              <div className="date-input-wrap" onClick={() => openNativeDatePicker(dateInputRef.current)}>
                <input
                  type="text"
                  className="date-display-input"
                  value={pickerToDisplay(datePicker)}
                  placeholder="dd/mm/yyyy"
                  readOnly
                />
                <input
                  ref={dateInputRef}
                  type="date"
                  className="date-native-input"
                  value={datePicker}
                  onChange={(e) => setDatePicker(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label">Month of Incentive</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">In Market Incentive</label>
              <input
                type="number"
                min="0"
                className="num"
                placeholder="0"
                value={inMarket}
                onChange={(e) => setInMarket(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Collection Incentive</label>
              <input
                type="number"
                min="0"
                className="num"
                placeholder="0"
                value={collection}
                onChange={(e) => setCollection(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Incentive Bonus</label>
              <input
                type="number"
                min="0"
                className="num"
                placeholder="0"
                value={bonus}
                onChange={(e) => setBonus(e.target.value)}
              />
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
        <div className="sec-title">All incentive entries</div>
        <div className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="history-table">
            <thead>
              <tr>
                <th className="left">Entry Date</th>
                <th className="left">Incentive Month</th>
                <th>In Market Incentive</th>
                <th>Collection Incentive</th>
                <th>Incentive Bonus</th>
                <th className="calc-col">Total</th>
                <th className="left" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      textAlign: 'center',
                      padding: 28,
                      color: 'var(--text-faint)',
                      fontStyle: 'italic',
                    }}
                  >
                    {incentiveRows.length === 0 ? 'No incentive entries added yet.' : 'No matches found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const realIdx = incentiveRows.indexOf(r);
                  const total =
                    (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0));
                  return (
                    <tr key={`${r.date}-${realIdx}`}>
                      <td className="left cell-date">{r.date}</td>
                      <td className="left">{formatIncentiveMonth(r.month) || '—'}</td>
                      <td className="cell-num">{fmtMoney(r.inMarket)}</td>
                      <td className="cell-num">{fmtMoney(r.collection)}</td>
                      <td className="cell-num">{fmtMoney(r.bonus)}</td>
                      <td className="calc-cell">{fmtMoney(total)}</td>
                      <td className="left">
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
                              className="action-btn delete"
                              onClick={() => onDeleteIncentive(realIdx)}
                              title="Delete"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr style={{ background: 'var(--ink)' }}>
                  <td className="left" style={{ color: 'white', fontWeight: 700 }}>
                    Total
                  </td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(shownInMarket)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(shownCollection)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(shownBonus)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(shownTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
