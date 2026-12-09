import React from 'react';
import { getPageNumbers } from '../utils/ledger';

interface PaginationBarProps {
  totalItems: number;
  currentPage: number;
  pageSize: number | 'all';
  onPageChange: (page: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
}) => {
  if (totalItems === 0) return null;

  const size = pageSize === 'all' ? totalItems : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / size));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * size;
  const endIdx = Math.min(startIdx + size, totalItems);
  const pages = getPageNumbers(safePage, totalPages);

  return (
    <div className="pagination-bar">
      <div className="pagination-status">
        Showing {startIdx + 1} to {endIdx} of {totalItems} entr{totalItems === 1 ? 'y' : 'ies'}
      </div>
      <div className="pagination-pages">
        <button
          className="page-btn"
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </button>
        {pages.map((p, i) =>
          p === '...' ? (
            <button key={`ellipsis-${i}`} className="page-btn ellipsis" disabled>
              …
            </button>
          ) : (
            <button
              key={p}
              className={`page-btn ${p === safePage ? 'active' : ''}`}
              onClick={() => onPageChange(p)}
            >
              {p}
            </button>
          )
        )}
        <button
          className="page-btn"
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
};
