import React from 'react';
import { AppMode, ViewName } from '../types/ledger';

interface SidebarProps {
  appMode: AppMode;
  activeView: ViewName;
  onSwitchView: (view: ViewName) => void;
  overdueCount: number;
  trashCount: number;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onExportBackup: () => void;
  onTriggerImport: () => void;
  onExportFullBackup: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onImportFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fridayBackupLocked?: boolean;
}

const LockSvg = () => (
  <svg className="rail-lock-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

export const Sidebar: React.FC<SidebarProps> = ({
  appMode,
  activeView,
  onSwitchView,
  overdueCount,
  trashCount,
  isDarkMode,
  onToggleDarkMode,
  onExportBackup,
  onTriggerImport,
  onExportFullBackup,
  fileInputRef,
  onImportFileChange,
  fridayBackupLocked = false,
}) => {
  return (
    <nav className="rail">
      <div className="rail-brand">
        <div className="rail-mark">
          <svg viewBox="0 0 40 40" width="100%" height="100%">
            <defs>
              <linearGradient id="ratnaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#3A82A8" />
                <stop offset="100%" stopColor="#1E4C68" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width="40" height="40" rx="10" fill="url(#ratnaGrad)" />
            <circle cx="20" cy="20" r="14.5" fill="none" stroke="#B8860B" strokeWidth="1.1" opacity="0.85" />
            <circle cx="20" cy="20" r="11.5" fill="none" stroke="#FFFFFF" strokeWidth="0.6" opacity="0.25" />
            <text
              x="14.5"
              y="26.5"
              textAnchor="middle"
              fontFamily="Spectral, serif"
              fontStyle="italic"
              fontWeight="600"
              fontSize="15.5"
              fill="#FFFFFF"
            >
              R
            </text>
            <text
              x="25.5"
              y="26.5"
              textAnchor="middle"
              fontFamily="Spectral, serif"
              fontStyle="italic"
              fontWeight="600"
              fontSize="15.5"
              fill="#E9C673"
            >
              T
            </text>
            <circle cx="29" cy="12" r="1.6" fill="#B8860B" />
          </svg>
        </div>
        <div>
          <div className="rail-name">Ratna Traders</div>
          <div className="rail-tag">Square Hygiene Ledger</div>
          {appMode === 'viewer' && <div className="rail-mode-badge">Viewer copy</div>}
        </div>
      </div>

      <div className="rail-nav">
        <div className="rail-section-label">Workspace</div>

        <div
          className={`rail-item ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => onSwitchView('dashboard')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="7" height="9" rx="1" />
            <rect x="14" y="3" width="7" height="5" rx="1" />
            <rect x="14" y="12" width="7" height="9" rx="1" />
            <rect x="3" y="16" width="7" height="5" rx="1" />
          </svg>
          Overview
        </div>

        <div
          className={`rail-item ${activeView === 'entry' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('entry')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          Daily Entry
          {fridayBackupLocked && <LockSvg />}
        </div>

        <div
          className={`rail-item ${activeView === 'report' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('report')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="9" y1="13" x2="15" y2="13" />
            <line x1="9" y1="17" x2="15" y2="17" />
          </svg>
          Full Ledger
          {fridayBackupLocked && <LockSvg />}
        </div>

        <div
          className={`rail-item ${
            activeView === 'proprietors' || activeView === 'proprietor-detail' ? 'active' : ''
          }${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('proprietors')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          Due Proprietors
          {fridayBackupLocked ? (
            <LockSvg />
          ) : (
            overdueCount > 0 && (
              <span
                className="rail-badge"
                title={`${overdueCount} proprietor${overdueCount === 1 ? '' : 's'} overdue 30+ days`}
              >
                {overdueCount > 99 ? '99+' : String(overdueCount)}
              </span>
            )
          )}
        </div>

        <div
          className={`rail-item ${activeView === 'incentive' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('incentive')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="8" r="6" />
            <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
          </svg>
          Monthly Incentive
          {fridayBackupLocked && <LockSvg />}
        </div>

        <div
          className={`rail-item ${activeView === 'display-slab' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('display-slab')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <line x1="7" y1="9" x2="17" y2="9" />
            <line x1="7" y1="14" x2="13" y2="14" />
          </svg>
          Display/Slab Adjustment
          {fridayBackupLocked && <LockSvg />}
        </div>

        <div
          className={`rail-item ${activeView === 'accounts' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('accounts')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="M2 9h20" />
            <path d="M7 14h.01M11 14h4" />
          </svg>
          Accounts
          {fridayBackupLocked && <LockSvg />}
        </div>

        <div
          className={`rail-item ${activeView === 'monthlyreport' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => onSwitchView('monthlyreport')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="9" y1="13" x2="15" y2="13" />
            <line x1="9" y1="17" x2="15" y2="17" />
          </svg>
          Monthly Report
          {fridayBackupLocked && <LockSvg />}
        </div>

        {appMode === 'owner' && (
          <div
            className={`rail-item ${activeView === 'insights' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
            onClick={() => onSwitchView('insights')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
              <path d="M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01" />
            </svg>
            Business Insights
            {fridayBackupLocked && <LockSvg />}
          </div>
        )}

        {appMode === 'owner' && (
          <div
            className={`rail-item ${activeView === 'trash' ? 'active' : ''}${fridayBackupLocked ? ' locked' : ''}`}
            onClick={() => onSwitchView('trash')}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
            Trash
            {fridayBackupLocked ? (
              <LockSvg />
            ) : (
              trashCount > 0 && (
                <span
                  className="rail-badge neutral"
                  title={`${trashCount} item${trashCount === 1 ? '' : 's'} in Trash`}
                >
                  {trashCount > 99 ? '99+' : String(trashCount)}
                </span>
              )
            )}
          </div>
        )}
      </div>

      <div className="rail-footer">
        <div className="rail-footer-label">Appearance</div>
        <button className="rail-footer-btn" id="dark-mode-toggle" onClick={onToggleDarkMode}>
          <svg className="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="5" />
            <line x1="12" y1="1" x2="12" y2="3" />
            <line x1="12" y1="21" x2="12" y2="23" />
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
            <line x1="1" y1="12" x2="3" y2="12" />
            <line x1="21" y1="12" x2="23" y2="12" />
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
          </svg>
          <svg className="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
          <span>{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
      </div>

      <div className="rail-footer">
        <div className="rail-footer-label">Backup &amp; transfer</div>
        <button
          className={`rail-footer-btn primary${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => (fridayBackupLocked ? onSwitchView('entry') : onExportBackup())}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Export Data
        </button>
        <button
          className={`rail-footer-btn${fridayBackupLocked ? ' locked' : ''}`}
          onClick={() => (fridayBackupLocked ? onSwitchView('entry') : onTriggerImport())}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          Import Data
        </button>
        {appMode === 'owner' && (
          <button
            className={`rail-footer-btn${fridayBackupLocked ? ' locked' : ''}`}
            onClick={() => (fridayBackupLocked ? onSwitchView('entry') : onExportFullBackup())}
            title={
              fridayBackupLocked
                ? 'Overview-এর Full Backup বাটনে ক্লিক করে শুক্রবারের ব্যাকআপ নিন'
                : undefined
            }
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20.5 7.28a2 2 0 0 0-.9-1.68l-8-4.99a2 2 0 0 0-2.2 0l-8 4.99A2 2 0 0 0 .5 7.28l8 5a2 2 0 0 0 2.2 0z" transform="translate(1.5 0)" />
              <path d="M3.29 7L12 12l8.71-5" />
              <line x1="12" y1="22" x2="12" y2="12" />
            </svg>
            Export Full Backup
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          style={{ display: 'none' }}
          onChange={onImportFileChange}
        />
      </div>
    </nav>
  );
};
