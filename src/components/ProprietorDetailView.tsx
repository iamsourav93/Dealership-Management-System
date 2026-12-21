import React, { useMemo, useState } from 'react';
import { AppMode, DueTransaction, Proprietor } from '../types/ledger';
import {
  buildProprietorCallUrl,
  buildProprietorMiniStatementText,
  buildProprietorReceiptText,
  buildProprietorReminderMessage,
  buildProprietorWhatsAppUrl,
  buildWhatsAppUrlWithMessage,
  copyTextToClipboard,
  fmtMoney,
  getProprietorEffectiveTags,
  getProprietorOverdueDays,
  getProprietorSummary,
  getProprietorTagTone,
  getTodayDisplayDate,
  MONTH_NAMES_SHORT,
  numClass,
  parseDisplayDate,
  pickerToDisplay,
} from '../utils/ledger';

interface ProprietorDetailViewProps {
  appMode: AppMode;
  proprietor: Proprietor;
  proprietorIndex: number;
  onBack: () => void;
  onSaveProprietor: (entry: Proprietor, editIndex: number) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

interface TimelineEvent {
  id: string;
  date: string;
  dateMs: number;
  type: 'due' | 'collection';
  dueAmount: number;
  collectionAmount: number;
  runningBalance: number;
}

export const ProprietorDetailView: React.FC<ProprietorDetailViewProps> = ({
  proprietor,
  proprietorIndex,
  onBack,
  onSaveProprietor,
  onToast,
}) => {
  const [txFilter, setTxFilter] = useState<'all' | 'due' | 'collection'>('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [receiptModalMode, setReceiptModalMode] = useState<'receipt' | 'statement' | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<TimelineEvent | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const [quickOpen, setQuickOpen] = useState(false);
  const [txDueAmount, setTxDueAmount] = useState('');
  const [txDueDate, setTxDueDate] = useState('');
  const [txDueCollection, setTxDueCollection] = useState('');
  const [txDueCollectionDate, setTxDueCollectionDate] = useState('');

  const summary = useMemo(() => getProprietorSummary(proprietor), [proprietor]);
  const effectiveTags = useMemo(() => getProprietorEffectiveTags(proprietor), [proprietor]);
  const tags = effectiveTags.allTags;
  const overdueDays = useMemo(() => getProprietorOverdueDays(proprietor), [proprietor]);
  const isOverdue30 = overdueDays !== null && overdueDays >= 30;
  const callUrl = buildProprietorCallUrl(proprietor.mobile);
  const waUrl = buildProprietorWhatsAppUrl(proprietor, overdueDays);

  const recoveryPct =
    summary.totalDue > 0
      ? Math.min(100, Math.max(0, Math.round((summary.totalCollection / summary.totalDue) * 100)))
      : summary.totalCollection > 0
        ? 100
        : 0;

  // Build chronological timeline events with running balance
  const timelineEvents = useMemo<TimelineEvent[]>(() => {
    const history = Array.isArray(proprietor.dueHistory) ? proprietor.dueHistory : [];
    const raw: Array<Omit<TimelineEvent, 'runningBalance'> & { seq: number }> = [];
    let seq = 0;

    history.forEach((h, idx) => {
      const dueAmt = +(h.dueAmount || 0);
      const colAmt = +(h.dueCollection || 0);
      if (dueAmt > 0) {
        const dObj = parseDisplayDate(h.dueDate);
        raw.push({
          id: `due-${idx}`,
          date: h.dueDate || '—',
          dateMs: dObj ? dObj.getTime() : 0,
          type: 'due',
          dueAmount: dueAmt,
          collectionAmount: 0,
          seq: seq++,
        });
      }
      if (colAmt > 0) {
        const cdObj = parseDisplayDate(h.dueCollectionDate);
        raw.push({
          id: `col-${idx}`,
          date: h.dueCollectionDate || '—',
          dateMs: cdObj ? cdObj.getTime() : 0,
          type: 'collection',
          dueAmount: 0,
          collectionAmount: colAmt,
          seq: seq++,
        });
      }
    });

    raw.sort((a, b) => {
      if (a.dateMs !== b.dateMs) return a.dateMs - b.dateMs;
      if (a.type !== b.type) return a.type === 'due' ? -1 : 1;
      return a.seq - b.seq;
    });

    let running = 0;
    return raw.map((ev) => {
      running += ev.dueAmount - ev.collectionAmount;
      return {
        id: ev.id,
        date: ev.date,
        dateMs: ev.dateMs,
        type: ev.type,
        dueAmount: ev.dueAmount,
        collectionAmount: ev.collectionAmount,
        runningBalance: running,
      };
    });
  }, [proprietor.dueHistory]);

  // Monthly or per-date grouped bar chart data (Due vs Collection)
  const activityBuckets = useMemo(() => {
    const dated = timelineEvents.filter((e) => e.dateMs > 0);
    if (dated.length === 0) return [];
    const spanDays =
      dated.length >= 2
        ? (dated[dated.length - 1].dateMs - dated[0].dateMs) / (1000 * 60 * 60 * 24)
        : 0;

    if (spanDays > 45) {
      const map = new Map<
        string,
        { key: string; label: string; due: number; collection: number; sortMs: number }
      >();
      dated.forEach((ev) => {
        const d = new Date(ev.dateMs);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            label: `${MONTH_NAMES_SHORT[d.getMonth()]} '${String(d.getFullYear()).slice(2)}`,
            due: 0,
            collection: 0,
            sortMs: new Date(d.getFullYear(), d.getMonth(), 1).getTime(),
          });
        }
        const b = map.get(key)!;
        b.due += ev.dueAmount;
        b.collection += ev.collectionAmount;
      });
      return Array.from(map.values()).sort((a, b) => a.sortMs - b.sortMs);
    }

    const map = new Map<
      string,
      { key: string; label: string; due: number; collection: number; sortMs: number }
    >();
    dated.forEach((ev) => {
      const key = ev.date;
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: ev.date.split('/').slice(0, 2).join('/'),
          due: 0,
          collection: 0,
          sortMs: ev.dateMs,
        });
      }
      const b = map.get(key)!;
      b.due += ev.dueAmount;
      b.collection += ev.collectionAmount;
    });
    return Array.from(map.values()).sort((a, b) => a.sortMs - b.sortMs);
  }, [timelineEvents]);

  const maxBucketVal = Math.max(
    ...activityBuckets.map((b) => Math.max(b.due, b.collection)),
    1
  );

  // SVG Area/Line chart geometry for Running Balance
  const balanceChart = useMemo(() => {
    if (timelineEvents.length === 0) return null;
    const width = 640;
    const height = 210;
    const padL = 62;
    const padR = 22;
    const padT = 18;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const balances = timelineEvents.map((e) => e.runningBalance);
    const minVal = Math.min(0, ...balances);
    const maxVal = Math.max(1, ...balances);
    const range = maxVal - minVal || 1;

    const pts = timelineEvents.map((ev, i) => {
      const x =
        timelineEvents.length === 1
          ? padL + plotW / 2
          : padL + (i / (timelineEvents.length - 1)) * plotW;
      const y = padT + (1 - (ev.runningBalance - minVal) / range) * plotH;
      return { x, y, ev };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const baseY = padT + (1 - (0 - minVal) / range) * plotH;
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
        : '';

    const ticks = [maxVal, minVal + range * 0.5, minVal].map((val) => ({
      val: Math.round(val),
      y: padT + (1 - (val - minVal) / range) * plotH,
    }));

    return { width, height, padL, padR, padT, padB, plotH, pts, linePath, areaPath, ticks, baseY };
  }, [timelineEvents]);

  const filteredEvents = useMemo(() => {
    const base =
      txFilter === 'all' ? timelineEvents : timelineEvents.filter((e) => e.type === txFilter);
    return sortOrder === 'newest' ? [...base].reverse() : base;
  }, [timelineEvents, txFilter, sortOrder]);

  const handleCopyReminder = async () => {
    const msg = buildProprietorReminderMessage(proprietor, overdueDays);
    const ok = await copyTextToClipboard(msg);
    if (ok) {
      setCopiedReminder(true);
      setTimeout(() => setCopiedReminder(false), 2200);
      onToast(`${proprietor.name}-এর WhatsApp/SMS রিমাইন্ডার কপি হয়েছে!`, 'success');
    } else {
      onToast('Could not copy message automatically — please check browser clipboard permission.', 'error');
    }
  };

  const activeReceiptEvent =
    selectedEvent || (timelineEvents.length > 0 ? timelineEvents[timelineEvents.length - 1] : null);

  const openReceiptForEvent = (ev: TimelineEvent) => {
    setSelectedEvent(ev);
    setCopiedReceipt(false);
    setReceiptModalMode('receipt');
  };

  const openMiniStatement = () => {
    if (!selectedEvent && timelineEvents.length > 0) {
      setSelectedEvent(timelineEvents[timelineEvents.length - 1]);
    }
    setCopiedReceipt(false);
    setReceiptModalMode('statement');
  };

  const activeReceiptText = useMemo(() => {
    if (receiptModalMode === 'receipt' && activeReceiptEvent) {
      return buildProprietorReceiptText(proprietor, activeReceiptEvent);
    }
    return buildProprietorMiniStatementText(proprietor, timelineEvents);
  }, [receiptModalMode, activeReceiptEvent, proprietor, timelineEvents]);

  const activeReceiptWaUrl = useMemo(
    () => buildWhatsAppUrlWithMessage(proprietor.mobile, activeReceiptText),
    [proprietor.mobile, activeReceiptText]
  );

  const handleCopyReceiptOrStatement = async () => {
    const ok = await copyTextToClipboard(activeReceiptText);
    if (ok) {
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2200);
      onToast(
        receiptModalMode === 'receipt'
          ? 'পেমেন্ট রসিদ WhatsApp মেসেজ হিসেবে কপি হয়েছে!'
          : 'মিনি স্টেটমেন্ট WhatsApp মেসেজ হিসেবে কপি হয়েছে!',
        'success'
      );
    } else {
      onToast('Could not copy automatically — please check browser clipboard permission.', 'error');
    }
  };

  const handlePrintReceipt = () => {
    document.body.classList.add('printing-receipt');
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('printing-receipt');
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  };

  const handleQuickAddTransaction = () => {
    const dueAmount = +txDueAmount || 0;
    const dueDate = pickerToDisplay(txDueDate);
    const dueCollection = +txDueCollection || 0;
    const dueCollectionDate = pickerToDisplay(txDueCollectionDate);

    if (dueAmount === 0 && dueCollection === 0) {
      onToast('Enter a due amount or a due collection to add.', 'error');
      return;
    }
    if (dueAmount > 0 && !dueDate) {
      onToast('Please pick a Due Date for this due amount.', 'error');
      return;
    }
    if (dueCollection > 0 && !dueCollectionDate) {
      onToast('Please pick a Due Collection Date for this collection.', 'error');
      return;
    }

    const nextHistory: DueTransaction[] = [
      ...(Array.isArray(proprietor.dueHistory) ? proprietor.dueHistory : []),
      { dueAmount, dueDate, dueCollection, dueCollectionDate },
    ];
    onSaveProprietor(
      {
        ...proprietor,
        dueHistory: nextHistory,
      },
      proprietorIndex
    );
    setTxDueAmount('');
    setTxDueDate('');
    setTxDueCollection('');
    setTxDueCollectionDate('');
    setQuickOpen(false);
  };

  return (
    <div id="view-proprietor-detail" className="view">
      <div className="topbar">
        <div className="prop-detail-back-row">
          <button type="button" className="btn btn-outline prop-back-btn" onClick={onBack}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to Due Proprietors
          </button>
          <div>
            <div className="topbar-title">{proprietor.name || 'Proprietor Details'}</div>
            <div className="topbar-date">
              {proprietor.shop ? `${proprietor.shop}` : 'Proprietor Account Statement'}
              {proprietor.mobile ? ` · ${proprietor.mobile}` : ''}
            </div>
          </div>
        </div>
        <div className="topbar-actions">
          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-whatsapp"
              title="WhatsApp-এ প্রি-ফিল্ড মেসেজসহ চ্যাট খুলুন"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              WhatsApp পাঠান
            </a>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() =>
                onToast(
                  `${proprietor.name}-এর মোবাইল নম্বর যোগ করা নেই — Due Proprietors থেকে Edit করে নম্বর দিন।`,
                  'error'
                )
              }
              title="মোবাইল নম্বর যোগ করুন"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
              WhatsApp (No Mobile)
            </button>
          )}
          {callUrl && (
            <a
              href={callUrl}
              className="btn btn-outline"
              title={`সরাসরি কল করুন (${proprietor.mobile})`}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
              Call {proprietor.mobile}
            </a>
          )}
          {summary.netDue > 0 && (
            <button
              type="button"
              className={`btn ${copiedReminder ? 'btn-success' : 'btn-outline'}`}
              onClick={handleCopyReminder}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {copiedReminder ? (
                  <polyline points="20 6 9 17 4 12" />
                ) : (
                  <>
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </>
                )}
              </svg>
              {copiedReminder ? 'Reminder Copied!' : 'Copy Message'}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={openMiniStatement}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="8" y1="13" x2="16" y2="13" />
              <line x1="8" y1="17" x2="16" y2="17" />
            </svg>
            রসিদ / Mini Statement
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Print
          </button>
        </div>
      </div>

      <div className="prop-print-header">
        <strong>Ratna Traders — Proprietor Statement:</strong> {proprietor.name}
        {proprietor.shop ? ` (${proprietor.shop})` : ''}
      </div>

      {/* Profile Hero */}
      <div className="hero" style={{ padding: '26px 30px' }}>
        <div className="hero-row">
          <div>
            <div className="hero-label">Net Due Outstanding</div>
            <div className="hero-value" style={{ fontSize: 38 }}>
              <span className="currency">৳</span>
              {summary.netDue.toLocaleString('en-IN')}
              {isOverdue30 && (
                <span className="prop-detail-overdue-badge">{overdueDays}d+ overdue</span>
              )}
            </div>
            <div className="prop-detail-meta-strip">
              {proprietor.shop && <span>Shop: {proprietor.shop}</span>}
              {proprietor.address && <span>Address: {proprietor.address}</span>}
              {proprietor.mobile && (
                callUrl ? (
                  <a href={callUrl} className="prop-hero-mobile-link" title="Click to call">
                    Mobile: {proprietor.mobile}
                  </a>
                ) : (
                  <span>Mobile: {proprietor.mobile}</span>
                )
              )}
            </div>
            {tags.length > 0 && (
              <div className="prop-detail-tags-row">
                {tags.map((tag) => {
                  const matchedAuto = effectiveTags.autoCategories.find((c) => c.label === tag);
                  const autoTitle = matchedAuto
                    ? matchedAuto.basis === 'overdue'
                      ? `স্বয়ংক্রিয় ক্যাটাগরি (Last Due Date থেকে ${matchedAuto.days} দিন বকেয়া — ৪৫ দিনের মধ্যে পরিশোধযোগ্য)`
                      : matchedAuto.basis === 'regular'
                        ? `স্বয়ংক্রিয় ক্যাটাগরি (Due 0 ও ${matchedAuto.days} দিনে পরিশোধ)`
                        : matchedAuto.basis === 'vip'
                          ? `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিনে ≥৳২০,০০০ পরিশোধ)`
                          : matchedAuto.basis === 'slow'
                            ? `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিনে আংশিক একাধিক কিস্তিতে পরিশোধ)`
                            : matchedAuto.basis === 'risk'
                              ? `স্বয়ংক্রিয় ক্যাটাগরি (Last Due Date থেকে ${matchedAuto.days} দিন — ৪৫+ দিন অপরিশোধিত)`
                              : `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিন)`
                    : undefined;
                  return (
                    <span
                      key={tag}
                      className={`prop-tag-badge tone-${getProprietorTagTone(tag)}`}
                      title={autoTitle}
                    >
                      <span className="prop-tag-dot" />
                      {tag}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-label">Last Due Date</div>
              <div className="hero-stat-val">{summary.lastDueDate || '—'}</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-label">Last Collection</div>
              <div className="hero-stat-val">{summary.lastCollectionDate || '—'}</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-label">Recovery Rate</div>
              <div className="hero-stat-val">{recoveryPct}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon rust">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <polyline points="19 12 12 19 5 12" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Total Due Given</div>
          <div className="stat-value">{fmtMoney(summary.totalDue)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Total Collected</div>
          <div className="stat-value">{fmtMoney(summary.totalCollection)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon teal">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Current Outstanding</div>
          <div className="stat-value">{fmtMoney(summary.netDue)}</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <div className="stat-icon gold">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            </div>
          </div>
          <div className="stat-label">Total Transactions</div>
          <div className="stat-value">{timelineEvents.length}</div>
        </div>
      </div>

      {/* Quick Add Transaction */}
      {!quickOpen ? (
        <div className="add-trigger" onClick={() => setQuickOpen(true)}>
          <div className="add-trigger-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </div>
          <div>
            <div className="add-trigger-title">Add Due / Collection Transaction</div>
            <div className="add-trigger-sub">
              Log a new due or payment directly for {proprietor.name}
            </div>
          </div>
        </div>
      ) : (
        <div className="ledger-form">
          <div className="form-head">
            <div>
              <div className="form-head-title">Record Transaction — {proprietor.name}</div>
              <div className="form-head-sub">
                Add a due amount, a collection payment, or both
              </div>
            </div>
            <button
              className="form-close-btn"
              onClick={() => setQuickOpen(false)}
              title="Close"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div className="due-tx-add-grid">
            <div className="field">
              <label className="field-label">Due Amount</label>
              <div className="input-with-icon">
                <span className="currency-prefix">৳</span>
                <input
                  type="number"
                  min="0"
                  className="num"
                  placeholder="0"
                  value={txDueAmount}
                  onChange={(e) => setTxDueAmount(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label">Due Date</label>
              <input
                type="date"
                value={txDueDate}
                onChange={(e) => setTxDueDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Due Collection</label>
              <div className="input-with-icon">
                <span className="currency-prefix">৳</span>
                <input
                  type="number"
                  min="0"
                  className="num"
                  placeholder="0"
                  value={txDueCollection}
                  onChange={(e) => setTxDueCollection(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label">Collection Date</label>
              <input
                type="date"
                value={txDueCollectionDate}
                onChange={(e) => setTxDueCollectionDate(e.target.value)}
              />
            </div>
            <div className="field" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-success"
                onClick={handleQuickAddTransaction}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Save Transaction
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="prop-detail-charts-grid">
        {/* Running Balance Line / Area Chart */}
        <div className="chart-card">
          <div className="sec-head">
            <div className="sec-title">Due Balance Trend</div>
            <span className="chart-granularity-badge">Running balance</span>
          </div>
          {!balanceChart ? (
            <div style={{ padding: 24, color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
              No transactions recorded for this proprietor yet.
            </div>
          ) : (
            <div className="prop-svg-chart-wrap">
              <svg
                viewBox={`0 0 ${balanceChart.width} ${balanceChart.height}`}
                className="prop-svg-chart"
              >
                <defs>
                  <linearGradient id="propBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--rust)" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="var(--rust)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {balanceChart.ticks.map((t, i) => (
                  <g key={i}>
                    <line
                      x1={balanceChart.padL}
                      y1={t.y}
                      x2={balanceChart.width - balanceChart.padR}
                      y2={t.y}
                      stroke="var(--paper-line)"
                      strokeDasharray={i === 1 ? '4 4' : undefined}
                      strokeWidth="1"
                    />
                    <text
                      x={balanceChart.padL - 8}
                      y={t.y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                      fill="var(--text-faint)"
                    >
                      ৳{t.val.toLocaleString('en-IN')}
                    </text>
                  </g>
                ))}

                {balanceChart.pts.length > 1 && (
                  <>
                    <path d={balanceChart.areaPath} fill="url(#propBalanceGrad)" />
                    <path
                      d={balanceChart.linePath}
                      fill="none"
                      stroke="var(--rust)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}

                {balanceChart.pts.map((p, idx) => {
                  const showLabel =
                    balanceChart.pts.length <= 8 ||
                    idx === 0 ||
                    idx === balanceChart.pts.length - 1 ||
                    idx % Math.ceil(balanceChart.pts.length / 6) === 0;
                  return (
                    <g key={p.ev.id}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={balanceChart.pts.length > 18 ? 3.5 : 4.5}
                        fill={p.ev.type === 'collection' ? 'var(--green)' : 'var(--rust)'}
                        stroke="var(--paper-card)"
                        strokeWidth="1.5"
                      >
                        <title>
                          {`${p.ev.date} — ${
                            p.ev.type === 'due'
                              ? `+Due ${fmtMoney(p.ev.dueAmount)}`
                              : `Collection ${fmtMoney(p.ev.collectionAmount)}`
                          } → Balance: ${fmtMoney(p.ev.runningBalance)}`}
                        </title>
                      </circle>
                      {showLabel && (
                        <text
                          x={p.x}
                          y={balanceChart.height - 10}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fill="var(--text-faint)"
                        >
                          {p.ev.date !== '—' ? p.ev.date.split('/').slice(0, 2).join('/') : '—'}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
          <div className="chart-legend">
            <div className="legend-item">
              <div className="legend-dot" style={{ background: 'var(--rust)' }} /> Due Added / Balance Trend
            </div>
            <div className="legend-item">
              <div className="legend-dot" style={{ background: 'var(--green)' }} /> Collection Event
            </div>
          </div>
        </div>

        {/* Bar Chart: Due vs Collection */}
        <div className="chart-card">
          <div className="sec-head">
            <div className="sec-title">Due Given vs Collected</div>
            {activityBuckets.length > 0 && (
              <span className="chart-granularity-badge">
                {activityBuckets[0]?.key.includes('-') ? 'Monthly' : 'By date'}
              </span>
            )}
          </div>
          <div className="chart-bars">
            {activityBuckets.length === 0 ? (
              <div style={{ padding: 24, color: 'var(--text-faint)', fontStyle: 'italic', fontSize: 12.5 }}>
                No dated transactions to chart yet.
              </div>
            ) : (
              activityBuckets.map((b) => (
                <div key={b.key} className="bar-group">
                  <div className="bar-stack">
                    <div
                      className="bar rust"
                      style={{ height: `${Math.max(2, (b.due / maxBucketVal) * 130)}px` }}
                      title={`Due Given: ${fmtMoney(b.due)}`}
                    />
                    <div
                      className="bar green"
                      style={{ height: `${Math.max(2, (b.collection / maxBucketVal) * 130)}px` }}
                      title={`Collected: ${fmtMoney(b.collection)}`}
                    />
                  </div>
                  <div className="bar-label">{b.label}</div>
                </div>
              ))
            )}
          </div>
          <div className="chart-legend">
            <div className="legend-item">
              <div className="legend-dot" style={{ background: 'var(--rust)' }} /> Due Given
            </div>
            <div className="legend-item">
              <div className="legend-dot" style={{ background: 'var(--green)' }} /> Collected
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History Table */}
      <div className="sec-head">
        <div className="sec-title-group">
          <div className="sec-title">Transaction History ({filteredEvents.length})</div>
          <div className="preset-chip-group">
            <button
              type="button"
              className={`preset-chip ${txFilter === 'all' ? 'active' : ''}`}
              onClick={() => setTxFilter('all')}
            >
              All ({timelineEvents.length})
            </button>
            <button
              type="button"
              className={`preset-chip ${txFilter === 'due' ? 'active' : ''}`}
              onClick={() => setTxFilter('due')}
            >
              Due Only ({timelineEvents.filter((e) => e.type === 'due').length})
            </button>
            <button
              type="button"
              className={`preset-chip ${txFilter === 'collection' ? 'active' : ''}`}
              onClick={() => setTxFilter('collection')}
            >
              Collections ({timelineEvents.filter((e) => e.type === 'collection').length})
            </button>
          </div>
        </div>
        <div className="entries-pagesize">
          <label htmlFor="prop-detail-sort">Order</label>
          <select
            id="prop-detail-sort"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="history-table">
            <thead>
              <tr>
                <th>#</th>
                <th className="left">Date</th>
                <th className="left">Type</th>
                <th>Due Given (+)</th>
                <th>Collected (−)</th>
                <th>Running Balance</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length === 0 ? (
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
                    No transactions match this filter.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev, idx) => (
                  <tr key={ev.id}>
                    <td className="cell-num">{idx + 1}</td>
                    <td className="left">{ev.date}</td>
                    <td className="left">
                      <span className={`prop-tx-pill ${ev.type}`}>
                        {ev.type === 'due' ? 'Due Added' : 'Collection'}
                      </span>
                    </td>
                    <td className={`cell-num ${ev.dueAmount > 0 ? 'neg' : ''}`}>
                      {ev.dueAmount > 0 ? fmtMoney(ev.dueAmount) : '—'}
                    </td>
                    <td className={`cell-num ${ev.collectionAmount > 0 ? 'pos' : ''}`}>
                      {ev.collectionAmount > 0 ? fmtMoney(ev.collectionAmount) : '—'}
                    </td>
                    <td className={`cell-num ${numClass(ev.runningBalance)}`}>
                      {fmtMoney(ev.runningBalance)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="action-btn receipt-btn"
                        onClick={() => openReceiptForEvent(ev)}
                        title="এই লেনদেনের রসিদ দেখুন / প্রিন্ট করুন"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                        <span>রসিদ</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {timelineEvents.length > 0 && (
              <tfoot>
                <tr style={{ background: 'var(--ink)' }}>
                  <td />
                  <td className="left" style={{ color: 'white', fontWeight: 700 }}>
                    Total
                  </td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(summary.totalDue)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(summary.totalCollection)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(summary.netDue)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Payment Receipt / Mini Statement Modal */}
      {receiptModalMode !== null && (
        <div
          className="modal-overlay open receipt-modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReceiptModalMode(null);
          }}
        >
          <div className="receipt-modal-box">
            <div className="receipt-modal-toolbar">
              <div className="preset-chip-group">
                <button
                  type="button"
                  className={`preset-chip ${receiptModalMode === 'receipt' ? 'active' : ''}`}
                  onClick={() => setReceiptModalMode('receipt')}
                  disabled={!activeReceiptEvent}
                >
                  লেনদেন রসিদ (Receipt)
                </button>
                <button
                  type="button"
                  className={`preset-chip ${receiptModalMode === 'statement' ? 'active' : ''}`}
                  onClick={() => setReceiptModalMode('statement')}
                >
                  মিনি স্টেটমেন্ট (Mini Statement)
                </button>
              </div>
              <div className="receipt-toolbar-actions">
                <button
                  type="button"
                  className={`btn ${copiedReceipt ? 'btn-success' : 'btn-outline'}`}
                  onClick={handleCopyReceiptOrStatement}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    {copiedReceipt ? (
                      <polyline points="20 6 9 17 4 12" />
                    ) : (
                      <>
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </>
                    )}
                  </svg>
                  {copiedReceipt ? 'Copied!' : 'WhatsApp Copy'}
                </button>
                {activeReceiptWaUrl && (
                  <a
                    href={activeReceiptWaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-whatsapp"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                    WhatsApp-এ পাঠান
                  </a>
                )}
                <button type="button" className="btn btn-primary" onClick={handlePrintReceipt}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="6 9 6 2 18 2 18 9" />
                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                    <rect x="6" y="14" width="12" height="8" />
                  </svg>
                  Print / PDF
                </button>
                <button
                  type="button"
                  className="form-close-btn"
                  onClick={() => setReceiptModalMode(null)}
                  title="Close"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="receipt-paper">
              <div className="receipt-head">
                <div>
                  <div className="receipt-brand">Ratna Traders</div>
                  <div className="receipt-subbrand">Square Health &amp; Hygiene — Distributor</div>
                </div>
                <div className="receipt-badge-col">
                  <span className="receipt-type-tag">
                    {receiptModalMode === 'receipt' ? 'PAYMENT RECEIPT' : 'MINI STATEMENT'}
                  </span>
                  <div className="receipt-date-small">
                    Date:{' '}
                    {receiptModalMode === 'receipt' && activeReceiptEvent
                      ? activeReceiptEvent.date
                      : getTodayDisplayDate()}
                  </div>
                </div>
              </div>

              <div className="receipt-party-box">
                <div>
                  <div className="receipt-party-label">Proprietor / Customer</div>
                  <div className="receipt-party-name">{proprietor.name}</div>
                  {proprietor.shop && <div className="receipt-party-meta">{proprietor.shop}</div>}
                </div>
                <div className="receipt-party-right">
                  {proprietor.mobile && <div>Mobile: {proprietor.mobile}</div>}
                  {proprietor.address && <div>{proprietor.address}</div>}
                </div>
              </div>

              {receiptModalMode === 'receipt' && activeReceiptEvent ? (
                (() => {
                  const prevBal =
                    activeReceiptEvent.runningBalance -
                    activeReceiptEvent.dueAmount +
                    activeReceiptEvent.collectionAmount;
                  const isCol = activeReceiptEvent.type === 'collection';
                  return (
                    <div className="receipt-calc-box">
                      <div className="receipt-calc-row">
                        <span>পূর্বের বাকি (Previous Balance)</span>
                        <strong>{fmtMoney(prevBal)}</strong>
                      </div>
                      <div className="receipt-calc-row">
                        <span>
                          {isCol ? 'পরিশোধ / জমা (Paid / Collected −)' : 'নতুন বাকি (New Due +)'}
                        </span>
                        <strong className={isCol ? 'pos' : 'neg'}>
                          {isCol
                            ? `−${fmtMoney(activeReceiptEvent.collectionAmount)}`
                            : `+${fmtMoney(activeReceiptEvent.dueAmount)}`}
                        </strong>
                      </div>
                      <div className="receipt-calc-total">
                        <span>বর্তমান বাকি (Balance After Entry)</span>
                        <strong>{fmtMoney(activeReceiptEvent.runningBalance)}</strong>
                      </div>
                      {activeReceiptEvent.runningBalance !== summary.netDue && (
                        <div className="receipt-calc-note">
                          * সর্বশেষ হিসাব অনুযায়ী বর্তমান নিট বাকি: {fmtMoney(summary.netDue)}
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <>
                  <div className="receipt-stmt-summary">
                    <div className="receipt-stmt-box">
                      <span>মোট বাকি</span>
                      <strong>{fmtMoney(summary.totalDue)}</strong>
                    </div>
                    <div className="receipt-stmt-box">
                      <span>মোট পরিশোধ</span>
                      <strong className="pos">{fmtMoney(summary.totalCollection)}</strong>
                    </div>
                    <div className="receipt-stmt-box net">
                      <span>বর্তমান নিট বাকি</span>
                      <strong className={summary.netDue > 0 ? 'neg' : 'pos'}>
                        {fmtMoney(summary.netDue)}
                      </strong>
                    </div>
                  </div>

                  <table className="receipt-stmt-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Particulars</th>
                        <th className="num">Amount</th>
                        <th className="num">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timelineEvents.length === 0 ? (
                        <tr>
                          <td colSpan={4} style={{ textAlign: 'center', padding: 14, color: '#6b7280' }}>
                            No transactions recorded yet.
                          </td>
                        </tr>
                      ) : (
                        timelineEvents.slice(-12).map((ev) => (
                          <tr key={ev.id}>
                            <td>{ev.date}</td>
                            <td>{ev.type === 'collection' ? 'জমা / Collected' : 'নতুন বাকি / Due'}</td>
                            <td className="num">
                              {ev.type === 'collection'
                                ? `−${fmtMoney(ev.collectionAmount)}`
                                : `+${fmtMoney(ev.dueAmount)}`}
                            </td>
                            <td className="num">{fmtMoney(ev.runningBalance)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  {timelineEvents.length > 12 && (
                    <div className="receipt-calc-note">
                      * সাম্প্রতিক ১২টি লেনদেন দেখানো হয়েছে (মোট লেনদেন: {timelineEvents.length}টি)।
                    </div>
                  )}
                </>
              )}

              <div className="receipt-footer">
                <div className="receipt-sig">
                  <div className="receipt-sig-line">Customer Signature</div>
                </div>
                <div className="receipt-thanks">ধন্যবাদান্তে — Ratna Traders</div>
                <div className="receipt-sig">
                  <div className="receipt-sig-line">Authorized Signature</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
