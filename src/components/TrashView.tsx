import React, { useState } from 'react';
import { TrashItem, TrashItemType } from '../types/ledger';
import { formatTrashTimeLeft } from '../utils/ledger';

interface TrashViewProps {
  todayDisplayLabel: string;
  trashItems: TrashItem[];
  onRestoreItem: (id: string) => void;
  onPermanentDeleteItem: (id: string) => void;
  onRequestEmptyTrash: () => void;
}

const TYPE_LABELS: Record<TrashItemType, string> = {
  ledger: 'Daily Entry',
  proprietor: 'Due Proprietor',
  incentive: 'Monthly Incentive',
  display_slab: 'Display/Slab Adjustment',
  investor_fund: 'Investor Fund',
};

export const TrashView: React.FC<TrashViewProps> = ({
  todayDisplayLabel,
  trashItems,
  onRestoreItem,
  onPermanentDeleteItem,
  onRequestEmptyTrash,
}) => {
  const [filterType, setFilterType] = useState<'all' | TrashItemType>('all');

  const sorted = trashItems
    .slice()
    .sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime());

  const filtered = filterType === 'all' ? sorted : sorted.filter((item) => item.type === filterType);

  return (
    <div id="view-trash" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Trash</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
        {trashItems.length > 0 && (
          <div className="topbar-actions">
            <button className="btn btn-danger" onClick={onRequestEmptyTrash}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="3 6 5 6 21 6" />
                <path d="M19 6l-1 14H6L5 6" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
              </svg>
              Empty Trash
            </button>
          </div>
        )}
      </div>

      <div className="trash-banner">
        <div className="trash-banner-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <div>
          <div className="trash-banner-title">7-Day Recovery Window</div>
          <div className="trash-banner-sub">
            কোনো ডেটা ডিলিট করলে তা ৭ দিন পর্যন্ত এখানে সংরক্ষিত থাকে। ৭ দিন পর স্বয়ংক্রিয়ভাবে মুছে যাবে।
          </div>
        </div>
      </div>

      {trashItems.length > 0 && (
        <div className="trash-filter-row">
          <div className="preset-chip-group">
            {(
              [
                ['all', `All (${trashItems.length})`],
                ['ledger', 'Daily Entry'],
                ['proprietor', 'Due Proprietors'],
                ['incentive', 'Monthly Incentive'],
                ['display_slab', 'Display/Slab'],
                ['investor_fund', 'Investor Fund'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={`preset-chip ${filterType === key ? 'active' : ''}`}
                onClick={() => setFilterType(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="trash-empty-card">
          <div className="trash-empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </div>
          <div className="trash-empty-title">
            {trashItems.length === 0 ? 'Trash is empty' : 'No deleted items in this category'}
          </div>
          <div className="trash-empty-sub">
            {trashItems.length === 0
              ? 'ভুলে কোনো এন্ট্রি ডিলিট করলে ৭ দিনের মধ্যে এখান থেকে ফিরিয়ে আনতে পারবেন।'
              : 'Select another filter above to view deleted items.'}
          </div>
        </div>
      ) : (
        <div className="trash-list">
          {filtered.map((item) => {
            const deletedDateLabel = new Date(item.deletedAt).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            const timeLeft = formatTrashTimeLeft(item.expiresAt);
            const isExpiringSoon =
              new Date(item.expiresAt).getTime() - Date.now() <= 24 * 60 * 60 * 1000;

            return (
              <div key={item.id} className="trash-item-card">
                <div className="trash-item-main">
                  <div className="trash-item-top">
                    <span className={`trash-type-badge type-${item.type}`}>
                      {TYPE_LABELS[item.type]}
                    </span>
                    <span className={`trash-expiry-badge ${isExpiringSoon ? 'urgent' : ''}`}>
                      {timeLeft}
                    </span>
                  </div>
                  <div className="trash-item-title">{item.label}</div>
                  <div className="trash-item-summary">{item.summary}</div>
                  <div className="trash-item-meta">Deleted on {deletedDateLabel}</div>
                </div>
                <div className="trash-item-actions">
                  <button
                    className="btn btn-success"
                    onClick={() => onRestoreItem(item.id)}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="1 4 1 10 7 10" />
                      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                    </svg>
                    Restore
                  </button>
                  <button
                    className="btn btn-ghost-dark"
                    onClick={() => onPermanentDeleteItem(item.id)}
                    title="Delete permanently"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14H6L5 6" />
                    </svg>
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
