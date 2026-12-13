import React from 'react';
import {
  CashCheckEntry,
  DisplaySlabRow,
  FinancialStatementStore,
  IncentiveRow,
  InvestorFundEntry,
  LedgerRow,
  MonthlyTarget,
  Proprietor,
  ToastItem,
  TrashItem,
} from '../types/ledger';
import { fmtMoney, parseDisplayDate } from '../utils/ledger';

export interface PendingImportState {
  isFullBackup: boolean;
  exportedAt?: string;
  openingCash: number | null;
  openingStock?: number | null;
  rows: LedgerRow[];
  proprietors: Proprietor[];
  incentiveRows: IncentiveRow[];
  displaySlabRows?: DisplaySlabRow[];
  investorFunds?: InvestorFundEntry[];
  cashChecks?: CashCheckEntry[];
  monthlyTargets?: Record<string, MonthlyTarget>;
  statementStore?: FinancialStatementStore;
  trashItems?: TrashItem[];
  rowDupes: string[];
  propDupes: string[];
}

interface ModalsProps {
  deleteEntryDate: string | null;
  onCloseDeleteEntry: () => void;
  onConfirmDeleteEntry: () => void;

  deleteProprietorName: string | null;
  onCloseDeleteProprietor: () => void;
  onConfirmDeleteProprietor: () => void;

  emptyTrashCount: number | null;
  onCloseEmptyTrash: () => void;
  onConfirmEmptyTrash: () => void;

  unsavedOpen: boolean;
  onCloseUnsaved: () => void;
  onConfirmDiscard: () => void;

  infoModal: { title: string; msg: string } | null;
  onCloseInfoModal: () => void;

  pendingImport: PendingImportState | null;
  existingRows: LedgerRow[];
  existingProprietors: Proprietor[];
  onCloseImportModal: () => void;
  onConfirmImport: () => void;

  toasts: ToastItem[];
}

export const ModalsAndToasts: React.FC<ModalsProps> = ({
  deleteEntryDate,
  onCloseDeleteEntry,
  onConfirmDeleteEntry,
  deleteProprietorName,
  onCloseDeleteProprietor,
  onConfirmDeleteProprietor,
  emptyTrashCount,
  onCloseEmptyTrash,
  onConfirmEmptyTrash,
  unsavedOpen,
  onCloseUnsaved,
  onConfirmDiscard,
  infoModal,
  onCloseInfoModal,
  pendingImport,
  existingRows,
  existingProprietors,
  onCloseImportModal,
  onConfirmImport,
  toasts,
}) => {
  const renderImportContent = () => {
    if (!pendingImport) return null;

    if (pendingImport.isFullBackup) {
      const exportedDate = pendingImport.exportedAt
        ? new Date(pendingImport.exportedAt).toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : 'an unknown date';

      return (
        <>
          <div
            style={{
              marginBottom: 10,
              padding: '10px 12px',
              background: 'var(--rust-wash)',
              border: '1.5px solid var(--rust)',
              borderRadius: 8,
              color: 'var(--rust)',
              fontWeight: 700,
              fontSize: '12.5px',
            }}
          >
            ⚠️ This is a Full Backup file (exported {exportedDate}). Importing it will{' '}
            <u>erase all current data in this copy</u> — Daily Entry, Due Proprietors, and Monthly
            Incentive — and replace it with exactly what&apos;s in this file. This cannot be undone.
          </div>
          This file contains:
          <br />
          <strong>{pendingImport.rows.length}</strong> ledger entr
          {pendingImport.rows.length === 1 ? 'y' : 'ies'}
          <br />
          <strong>{pendingImport.proprietors.length}</strong> proprietor record
          {pendingImport.proprietors.length === 1 ? '' : 's'}
          <br />
          <strong>{pendingImport.incentiveRows.length}</strong> incentive entr
          {pendingImport.incentiveRows.length === 1 ? 'y' : 'ies'}
          <br />
          {pendingImport.displaySlabRows && pendingImport.displaySlabRows.length > 0 && (
            <>
              <strong>{pendingImport.displaySlabRows.length}</strong> Display/Slab adjustment entr
              {pendingImport.displaySlabRows.length === 1 ? 'y' : 'ies'}
              <br />
            </>
          )}
          {pendingImport.investorFunds && pendingImport.investorFunds.length > 0 && (
            <>
              <strong>{pendingImport.investorFunds.length}</strong> investor fund entr
              {pendingImport.investorFunds.length === 1 ? 'y' : 'ies'}
              <br />
            </>
          )}
          {pendingImport.cashChecks && pendingImport.cashChecks.length > 0 && (
            <>
              <strong>{pendingImport.cashChecks.length}</strong> cash check record
              {pendingImport.cashChecks.length === 1 ? '' : 's'}
              <br />
            </>
          )}
          {pendingImport.monthlyTargets &&
            Object.keys(pendingImport.monthlyTargets).length > 0 && (
              <>
                <strong>{Object.keys(pendingImport.monthlyTargets).length}</strong> monthly target
                {Object.keys(pendingImport.monthlyTargets).length === 1 ? '' : 's'}
                <br />
              </>
            )}
          {pendingImport.trashItems && pendingImport.trashItems.length > 0 && (
            <>
              <strong>{pendingImport.trashItems.length}</strong> trash item
              {pendingImport.trashItems.length === 1 ? '' : 's'}
              <br />
            </>
          )}
          {pendingImport.openingCash !== null && (
            <>
              Business opening cash: <strong>{fmtMoney(pendingImport.openingCash)}</strong>
              <br />
            </>
          )}
          {pendingImport.openingStock !== null && pendingImport.openingStock !== undefined && (
            <>
              Opening product stock: <strong>{fmtMoney(pendingImport.openingStock)}</strong>
              <br />
            </>
          )}
          <div style={{ marginTop: 10 }}>
            Anything currently in this copy that isn&apos;t in the file will be permanently removed.
          </div>
        </>
      );
    }

    const existingRowMap = new Map(existingRows.map((r) => [r.date, r]));
    const newRows: LedgerRow[] = [];
    const identicalRows: LedgerRow[] = [];
    const conflictRows: LedgerRow[] = [];

    pendingImport.rows.forEach((r) => {
      const ex = existingRowMap.get(r.date);
      if (!ex) newRows.push(r);
      else if (JSON.stringify(ex) === JSON.stringify(r)) identicalRows.push(r);
      else conflictRows.push(r);
    });

    const existingPropMap = new Map(existingProprietors.map((p) => [p.name, p]));
    const newP: Proprietor[] = [];
    const identicalP: Proprietor[] = [];
    const conflictP: Proprietor[] = [];

    pendingImport.proprietors.forEach((p) => {
      const ex = existingPropMap.get(p.name);
      if (!ex) newP.push(p);
      else if (JSON.stringify(ex) === JSON.stringify(p)) identicalP.push(p);
      else conflictP.push(p);
    });

    const fmtD = (d: Date) =>
      `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const dateObjs = pendingImport.rows
      .map((r) => parseDisplayDate(r.date))
      .filter((d): d is Date => d !== null)
      .sort((a, b) => a.getTime() - b.getTime());

    return (
      <>
        {(pendingImport.rowDupes.length > 0 || pendingImport.propDupes.length > 0) && (
          <div
            style={{
              marginBottom: 10,
              padding: '9px 12px',
              background: 'var(--gold-wash)',
              border: '1px solid var(--gold)',
              borderRadius: 8,
              color: '#7A5A00',
              fontWeight: 600,
              fontSize: 12,
            }}
          >
            ⚠️ This file itself contains duplicate entries for the same{' '}
            {pendingImport.rowDupes.length > 0 && (
              <>
                date{pendingImport.rowDupes.length === 1 ? '' : 's'} (
                {pendingImport.rowDupes.slice(0, 5).join(', ')}
                {pendingImport.rowDupes.length > 5 ? '…' : ''})
              </>
            )}
            {pendingImport.rowDupes.length > 0 && pendingImport.propDupes.length > 0 && ' and '}
            {pendingImport.propDupes.length > 0 && (
              <>
                proprietor name{pendingImport.propDupes.length === 1 ? '' : 's'} (
                {pendingImport.propDupes.slice(0, 5).join(', ')}
                {pendingImport.propDupes.length > 5 ? '…' : ''})
              </>
            )}
            . Only the last one of each will be imported — please check the source data.
          </div>
        )}

        {pendingImport.rows.length > 0 && (
          <>
            <strong>{pendingImport.rows.length}</strong> ledger entr
            {pendingImport.rows.length === 1 ? 'y' : 'ies'} found
            {pendingImport.rows.length <= 8
              ? ` (${pendingImport.rows.map((r) => r.date).join(', ')}).`
              : dateObjs.length > 0
                ? ` — spanning ${fmtD(dateObjs[0])} to ${fmtD(dateObjs[dateObjs.length - 1])}.`
                : '.'}
            <br />
            {newRows.length > 0 && (
              <>
                <strong>{newRows.length}</strong> new entr{newRows.length === 1 ? 'y' : 'ies'} will be
                added.{' '}
              </>
            )}
            {identicalRows.length > 0 && (
              <>
                <strong>{identicalRows.length}</strong> already match
                {identicalRows.length === 1 ? 'es' : ''} — no change.{' '}
              </>
            )}
            <br />
            {conflictRows.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  padding: '9px 12px',
                  background: 'var(--rust-wash)',
                  border: '1px solid var(--rust)',
                  borderRadius: 8,
                  color: 'var(--rust)',
                  fontWeight: 600,
                  fontSize: 12,
                }}
              >
                ⚠️ {conflictRows.length} date{conflictRows.length === 1 ? '' : 's'} already have{' '}
                <em>different</em> data saved here and will be overwritten:{' '}
                {conflictRows
                  .map((r) => r.date)
                  .slice(0, 6)
                  .join(', ')}
                {conflictRows.length > 6 ? '…' : ''}
              </div>
            )}
          </>
        )}

        {pendingImport.proprietors.length > 0 && (
          <>
            <div style={{ marginTop: 10 }}>
              <strong>{pendingImport.proprietors.length}</strong> proprietor record
              {pendingImport.proprietors.length === 1 ? '' : 's'} found (
              {pendingImport.proprietors
                .map((p) => p.name)
                .slice(0, 6)
                .join(', ')}
              {pendingImport.proprietors.length > 6 ? '…' : ''}).
              <br />
              {newP.length > 0 && (
                <>
                  <strong>{newP.length}</strong> new proprietor{newP.length === 1 ? '' : 's'} will be
                  added.{' '}
                </>
              )}
              {identicalP.length > 0 && (
                <>
                  <strong>{identicalP.length}</strong> already match
                  {identicalP.length === 1 ? 'es' : ''} — no change.{' '}
                </>
              )}
            </div>
            {conflictP.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  padding: '9px 12px',
                  background: 'var(--rust-wash)',
                  border: '1px solid var(--rust)',
                  borderRadius: 8,
                  color: 'var(--rust)',
                  fontWeight: 600,
                  fontSize: 12,
                }}
              >
                ⚠️ {conflictP.length} proprietor{conflictP.length === 1 ? '' : 's'} already have{' '}
                <em>different</em> data saved here and will be overwritten:{' '}
                {conflictP
                  .map((p) => p.name)
                  .slice(0, 6)
                  .join(', ')}
                {conflictP.length > 6 ? '…' : ''}
              </div>
            )}
          </>
        )}

        {pendingImport.incentiveRows.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <strong>{pendingImport.incentiveRows.length}</strong> monthly incentive entr
            {pendingImport.incentiveRows.length === 1 ? 'y' : 'ies'} found.
          </div>
        )}

        {pendingImport.displaySlabRows && pendingImport.displaySlabRows.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <strong>{pendingImport.displaySlabRows.length}</strong> Display/Slab adjustment entr
            {pendingImport.displaySlabRows.length === 1 ? 'y' : 'ies'} found.
          </div>
        )}

        {pendingImport.investorFunds && pendingImport.investorFunds.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <strong>{pendingImport.investorFunds.length}</strong> investor fund entr
            {pendingImport.investorFunds.length === 1 ? 'y' : 'ies'} found.
          </div>
        )}

        {pendingImport.cashChecks && pendingImport.cashChecks.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <strong>{pendingImport.cashChecks.length}</strong> cash check record
            {pendingImport.cashChecks.length === 1 ? '' : 's'} found.
          </div>
        )}

        <div style={{ marginTop: 10 }}>All your other existing data stays untouched.</div>
      </>
    );
  };

  const hasIncrementalConflicts = (() => {
    if (!pendingImport || pendingImport.isFullBackup) return false;
    const existingRowMap = new Map(existingRows.map((r) => [r.date, r]));
    const existingPropMap = new Map(existingProprietors.map((p) => [p.name, p]));
    const rowC = pendingImport.rows.some((r) => {
      const ex = existingRowMap.get(r.date);
      return ex && JSON.stringify(ex) !== JSON.stringify(r);
    });
    const propC = pendingImport.proprietors.some((p) => {
      const ex = existingPropMap.get(p.name);
      return ex && JSON.stringify(ex) !== JSON.stringify(p);
    });
    return rowC || propC;
  })();

  return (
    <>
      {/* Import Modal */}
      <div className={`modal-overlay ${pendingImport ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon" style={{ background: 'var(--teal-wash)', color: 'var(--teal-deep)' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <div className="modal-title">Import this data?</div>
          <div className="modal-msg">{renderImportContent()}</div>
          <div className="modal-actions">
            <button className="btn btn-ghost-dark" onClick={onCloseImportModal}>
              Cancel
            </button>
            <button
              className={`btn ${
                pendingImport?.isFullBackup || hasIncrementalConflicts ? 'btn-danger' : 'btn-primary'
              }`}
              onClick={onConfirmImport}
            >
              {pendingImport?.isFullBackup
                ? 'Erase & Replace All Data'
                : hasIncrementalConflicts
                  ? 'Import anyway'
                  : 'Import'}
            </button>
          </div>
        </div>
      </div>

      {/* Info Modal */}
      <div className={`modal-overlay ${infoModal ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon" style={{ background: 'var(--gold-wash)', color: 'var(--gold)' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </div>
          <div className="modal-title">{infoModal?.title || 'Notice'}</div>
          <div className="modal-msg">{infoModal?.msg}</div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={onCloseInfoModal}>
              Got it
            </button>
          </div>
        </div>
      </div>

      {/* Unsaved Changes Modal */}
      <div className={`modal-overlay ${unsavedOpen ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon" style={{ background: 'var(--gold-wash)', color: 'var(--gold)' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="modal-title">Discard unsaved changes?</div>
          <div className="modal-msg">
            You&apos;ve entered data in this form that hasn&apos;t been saved. If you leave now, it
            will be lost.
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost-dark" onClick={onCloseUnsaved}>
              Keep editing
            </button>
            <button className="btn btn-danger" onClick={onConfirmDiscard}>
              Discard changes
            </button>
          </div>
        </div>
      </div>

      {/* Delete Entry Modal */}
      <div className={`modal-overlay ${deleteEntryDate !== null ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="modal-title">Move this entry to Trash?</div>
          <div className="modal-msg">
            The entry for <strong>{deleteEntryDate}</strong> will be moved to Trash (recoverable for 7 days), and every entry after it will recalculate.
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost-dark" onClick={onCloseDeleteEntry}>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={onConfirmDeleteEntry}>
              Move to Trash
            </button>
          </div>
        </div>
      </div>

      {/* Delete Proprietor Modal */}
      <div className={`modal-overlay ${deleteProprietorName !== null ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="modal-title">Move this proprietor to Trash?</div>
          <div className="modal-msg">
            <strong>{deleteProprietorName}</strong> will be moved to Trash and can be restored within 7 days.
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost-dark" onClick={onCloseDeleteProprietor}>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={onConfirmDeleteProprietor}>
              Move to Trash
            </button>
          </div>
        </div>
      </div>

      {/* Empty Trash Modal */}
      <div className={`modal-overlay ${emptyTrashCount !== null ? 'open' : ''}`}>
        <div className="modal">
          <div className="modal-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="modal-title">Empty Trash permanently?</div>
          <div className="modal-msg">
            All <strong>{emptyTrashCount}</strong> item{emptyTrashCount === 1 ? '' : 's'} in Trash will be permanently erased and cannot be recovered.
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost-dark" onClick={onCloseEmptyTrash}>
              Cancel
            </button>
            <button className="btn btn-danger" onClick={onConfirmEmptyTrash}>
              Empty Trash
            </button>
          </div>
        </div>
      </div>

      {/* Toast Container */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              {t.type === 'error' ? (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </>
              ) : (
                <polyline points="20 6 9 17 4 12" />
              )}
            </svg>
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </>
  );
};
