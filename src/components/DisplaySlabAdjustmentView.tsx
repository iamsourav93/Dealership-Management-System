import React, { useEffect, useRef, useState } from 'react';
import { AppMode, DisplaySlabRow } from '../types/ledger';
import {
  dateToPickerFormat,
  fmtMoney,
  formatIncentiveMonth,
  numClass,
  openNativeDatePicker,
  pickerToDisplay,
} from '../utils/ledger';
import { PaginationBar } from './PaginationBar';

interface DisplaySlabAdjustmentViewProps {
  appMode: AppMode;
  todayDisplayLabel: string;
  rows: DisplaySlabRow[];
  onSaveEntry: (entry: Omit<DisplaySlabRow, 'id'> & { id?: string }, editIndex: number) => void;
  onDeleteEntry: (index: number) => void;
  onRequestDiscard: (discardFn: () => void) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

export const DisplaySlabAdjustmentView: React.FC<DisplaySlabAdjustmentViewProps> = ({
  appMode,
  todayDisplayLabel,
  rows,
  onSaveEntry,
  onDeleteEntry,
  onRequestDiscard,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(-1);
  const [datePicker, setDatePicker] = useState('');
  const [month, setMonth] = useState('');
  const [adjustment, setAdjustment] = useState('');
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState(1);

  const formRef = useRef<HTMLDivElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const buildSnapshot = (dp = datePicker, m = month, adj = adjustment) =>
    JSON.stringify({
      date: dp ? pickerToDisplay(dp) : '',
      month: m,
      adjustment: adj.trim() === '' ? '' : Number(adj) || 0,
    });

  const resetForm = () => {
    setEditIndex(-1);
    setDatePicker('');
    setMonth('');
    setAdjustment('');
    setSnapshot(null);
  };

  const openNewForm = () => {
    resetForm();
    setFormOpen(true);
    setSnapshot(buildSnapshot('', '', ''));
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
    const r = rows[idx];
    if (!r) return;
    const dp = dateToPickerFormat(r.date);
    const m = r.month || '';
    const adj = String(r.adjustment ?? 0);
    setEditIndex(idx);
    setDatePicker(dp);
    setMonth(m);
    setAdjustment(adj);
    setFormOpen(true);
    setSnapshot(buildSnapshot(dp, m, adj));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  const handleSave = () => {
    const displayDate = datePicker ? pickerToDisplay(datePicker) : '';
    if (!displayDate) {
      onToast('Please select an entry date before saving.', 'error');
      return;
    }
    if (!month) {
      onToast('Please select the Month of Adjustment.', 'error');
      return;
    }
    const trimmed = adjustment.trim();
    const numericVal = trimmed === '' ? NaN : Number(trimmed);
    if (!isFinite(numericVal)) {
      onToast('Please enter a valid adjustment amount in BDT.', 'error');
      return;
    }

    onSaveEntry(
      {
        ...(editIndex >= 0 && rows[editIndex]?.id ? { id: rows[editIndex].id } : {}),
        date: displayDate,
        month,
        adjustment: numericVal,
      },
      editIndex
    );
    closeFormImmediate();
  };

  const grandTotal = rows.reduce((s, r) => s + (+(r.adjustment || 0)), 0);

  const q = searchQuery.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          (r.date || '').toLowerCase().includes(q) ||
          formatIncentiveMonth(r.month || '').toLowerCase().includes(q) ||
          String(r.adjustment || 0).toLowerCase().includes(q)
      )
    : rows;

  const totalItems = filtered.length;
  const effectiveSize = pageSize === 'all' ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * effectiveSize;
  const pageData = pageSize === 'all' ? filtered : filtered.slice(startIdx, startIdx + effectiveSize);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const shownTotal = filtered.reduce((s, r) => s + (+(r.adjustment || 0)), 0);

  return (
    <div id="view-display-slab" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Display/Slab Adjustment</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
      </div>

      <div className="hero">
        <div className="hero-row">
          <div>
            <div className="hero-label">Total Display/Slab Adjustment (BDT)</div>
            <div className="hero-value" style={{ fontSize: 38 }}>
              {grandTotal < 0 ? '−' : ''}
              <span className="currency">৳</span>
              {Math.abs(grandTotal).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-label">Entries logged</div>
              <div className="hero-stat-val">{rows.length}</div>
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
            <div className="add-trigger-title">Add a new adjustment entry</div>
            <div className="add-trigger-sub">
              Record Display/Slab adjustment date and amount in BDT
            </div>
          </div>
        </div>
      ) : (
        <div className="ledger-form" ref={formRef}>
          <div className="form-head">
            <div>
              <div className="form-head-title">
                {editIndex >= 0
                  ? `Editing entry — ${month ? formatIncentiveMonth(month) : pickerToDisplay(datePicker)}`
                  : 'New Display/Slab adjustment'}
              </div>
              <div className="form-head-sub">
                Select Entry Date, Month of Adjustment, and enter the adjustment amount in BDT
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
              <div
                className="date-input-wrap"
                onClick={() => openNativeDatePicker(dateInputRef.current)}
              >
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
              <label className="field-label">Month of Adjustment</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label">Adjustment (BDT)</label>
              <div className="input-with-icon">
                <span className="currency-prefix">৳</span>
                <input
                  type="number"
                  className="num"
                  placeholder="0"
                  value={adjustment}
                  onChange={(e) => setAdjustment(e.target.value)}
                />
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
          <div className="sec-title">All adjustment entries</div>
          <div className="entries-pagesize">
            <label htmlFor="slab-pagesize-select">Show</label>
            <select
              id="slab-pagesize-select"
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
            <label htmlFor="slab-pagesize-select">entries</label>
          </div>
        </div>
        <div className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search date, month or amount…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="history-table">
            <thead>
              <tr>
                <th className="left">Entry Date</th>
                <th className="left">Month of Adjustment</th>
                <th>Adjustment (BDT)</th>
                <th className="left" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {pageData.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      textAlign: 'center',
                      padding: 28,
                      color: 'var(--text-faint)',
                      fontStyle: 'italic',
                    }}
                  >
                    {rows.length === 0
                      ? 'No Display/Slab adjustment entries added yet.'
                      : 'No matches found.'}
                  </td>
                </tr>
              ) : (
                pageData.map((r) => {
                  const realIdx = rows.indexOf(r);
                  return (
                    <tr key={r.id || `${r.date}-${realIdx}`}>
                      <td className="left cell-date">{r.date}</td>
                      <td className="left">{r.month ? formatIncentiveMonth(r.month) : '—'}</td>
                      <td className={`cell-num ${numClass(r.adjustment)}`}>
                        {fmtMoney(r.adjustment)}
                      </td>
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
                              onClick={() => onDeleteEntry(realIdx)}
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
                })
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot>
                <tr style={{ background: 'var(--ink)' }}>
                  <td className="left" style={{ color: 'white', fontWeight: 700 }}>
                    Total
                  </td>
                  <td />
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(shownTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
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
