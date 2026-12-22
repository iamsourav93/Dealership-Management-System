import React, { useEffect, useRef, useState } from 'react';
import { AppMode, ComputedLedgerRow, DueTransaction, Proprietor } from '../types/ledger';
import {
  AUTO_PROPRIETOR_CATEGORIES,
  buildProprietorCallUrl,
  buildProprietorReminderMessage,
  buildProprietorWhatsAppUrl,
  computeDueReconciliation,
  copyTextToClipboard,
  dateToPickerFormat,
  fmtMoney,
  getProprietorAutoCategories,
  getProprietorEffectiveTags,
  getProprietorOverdueDays,
  getProprietorSummary,
  getProprietorTagTone,
  isAutoProprietorCategoryTag,
  isProprietorOverdue30Plus,
  isValidBDMobile,
  normalizeProprietorCustomTags,
  numClass,
  parseDisplayDate,
  pickerToDisplay,
  PROPRIETOR_TAG_PRESETS,
} from '../utils/ledger';
import { PaginationBar } from './PaginationBar';

interface DueProprietorsViewProps {
  appMode: AppMode;
  todayDisplayLabel: string;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  onSaveProprietor: (entry: Proprietor, editIndex: number) => void;
  onRequestDeleteProprietor: (index: number) => void;
  onOpenProprietorDetail: (index: number) => void;
  onRequestDiscard: (discardFn: () => void) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

export const DueProprietorsView: React.FC<DueProprietorsViewProps> = ({
  appMode,
  todayDisplayLabel,
  computed,
  proprietors,
  onSaveProprietor,
  onRequestDeleteProprietor,
  onOpenProprietorDetail,
  onRequestDiscard,
  onToast,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editIndex, setEditIndex] = useState(-1);
  const [name, setName] = useState('');
  const [shop, setShop] = useState('');
  const [address, setAddress] = useState('');
  const [mobile, setMobile] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [dueHistory, setDueHistory] = useState<DueTransaction[]>([]);

  const [txDueAmount, setTxDueAmount] = useState('');
  const [txDueDate, setTxDueDate] = useState('');
  const [txDueCollection, setTxDueCollection] = useState('');
  const [txDueCollectionDate, setTxDueCollectionDate] = useState('');

  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('all');
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState(1);

  const formRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const buildSnapshot = (
    n = name,
    s = shop,
    a = address,
    m = mobile,
    tg = tags,
    dh = dueHistory,
    da = txDueAmount,
    dd = txDueDate,
    dc = txDueCollection,
    dcd = txDueCollectionDate
  ) =>
    JSON.stringify({
      name: n,
      shop: s,
      address: a,
      mobile: m,
      tags: tg,
      dueHistory: dh,
      txDueAmount: da,
      txDueDate: dd,
      txDueCollection: dc,
      txDueCollectionDate: dcd,
    });

  const resetFormFields = () => {
    setEditIndex(-1);
    setName('');
    setShop('');
    setAddress('');
    setMobile('');
    setTags([]);
    setCustomTagInput('');
    setDueHistory([]);
    setTxDueAmount('');
    setTxDueDate('');
    setTxDueCollection('');
    setTxDueCollectionDate('');
    setSnapshot(null);
  };

  const openNewForm = () => {
    resetFormFields();
    setFormOpen(true);
    setSnapshot(buildSnapshot('', '', '', '', [], [], '', '', '', ''));
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      nameInputRef.current?.focus();
    }, 20);
  };

  const closeFormImmediate = () => {
    setFormOpen(false);
    resetFormFields();
  };

  const handleCancel = () => {
    if (snapshot !== null && buildSnapshot() !== snapshot) {
      onRequestDiscard(closeFormImmediate);
      return;
    }
    closeFormImmediate();
  };

  const handleEdit = (idx: number) => {
    const p = proprietors[idx];
    const clonedHist = Array.isArray(p.dueHistory) ? p.dueHistory.map((h) => ({ ...h })) : [];
    const propTags = normalizeProprietorCustomTags(p.tags);
    setEditIndex(idx);
    setName(p.name || '');
    setShop(p.shop || '');
    setAddress(p.address || '');
    setMobile(p.mobile || '');
    setTags(propTags);
    setCustomTagInput('');
    setDueHistory(clonedHist);
    setTxDueAmount('');
    setTxDueDate('');
    setTxDueCollection('');
    setTxDueCollectionDate('');
    setFormOpen(true);
    setSnapshot(
      buildSnapshot(p.name || '', p.shop || '', p.address || '', p.mobile || '', propTags, clonedHist, '', '', '', '')
    );
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 20);
  };

  const toggleTag = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    setTags((prev) => {
      const exists = prev.some((t) => t.toLowerCase() === trimmed.toLowerCase());
      if (exists) {
        return prev.filter((t) => t.toLowerCase() !== trimmed.toLowerCase());
      }
      return [...prev, trimmed];
    });
  };

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (!trimmed) return;
    if (isAutoProprietorCategoryTag(trimmed)) {
      onToast('এই ক্যাটাগরিটি বকেয়া পরিশোধের দিনের ভিত্তিতে স্বয়ংক্রিয়ভাবে নির্ধারিত হয়।', 'error');
      setCustomTagInput('');
      return;
    }
    if (tags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setCustomTagInput('');
      return;
    }
    setTags((prev) => [...prev, trimmed]);
    setCustomTagInput('');
  };

  const handleAddTx = () => {
    const dueAmount = +txDueAmount || 0;
    const dueDate = pickerToDisplay(txDueDate);
    const dueCollection = +txDueCollection || 0;
    const dueCollectionDate = pickerToDisplay(txDueCollectionDate);

    if (dueAmount === 0 && dueCollection === 0) {
      onToast('Enter a due amount or a due collection to add an entry.', 'error');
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

    setDueHistory((prev) => [
      ...prev,
      { dueAmount, dueDate, dueCollection, dueCollectionDate },
    ]);
    setTxDueAmount('');
    setTxDueCollection('');
    setTxDueDate('');
    setTxDueCollectionDate('');
    onToast('Transaction added — remember to Save proprietor.', 'success');
  };

  const handleEditTx = (idx: number) => {
    const tx = dueHistory[idx];
    if (!tx) return;
    setTxDueAmount(tx.dueAmount ? String(tx.dueAmount) : '');
    setTxDueDate(dateToPickerFormat(tx.dueDate || ''));
    setTxDueCollection(tx.dueCollection ? String(tx.dueCollection) : '');
    setTxDueCollectionDate(dateToPickerFormat(tx.dueCollectionDate || ''));
    setDueHistory((prev) => prev.filter((_, i) => i !== idx));
    onToast('Transaction loaded into the form below — adjust and click "Add entry" to save it back.', 'success');
  };

  const handleRemoveTx = (idx: number) => {
    setDueHistory((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    const trimmedShop = shop.trim();
    const trimmedAddress = address.trim();
    const mobileRaw = mobile.trim();

    if (!trimmedName) {
      onToast('Please enter the proprietor name.', 'error');
      return;
    }
    if (!isValidBDMobile(mobileRaw)) {
      onToast('Please enter a valid mobile number, e.g. 01712345678.', 'error');
      return;
    }
    const pendingDue = +txDueAmount || 0;
    const pendingDueDate = pickerToDisplay(txDueDate);
    const pendingCol = +txDueCollection || 0;
    const pendingColDate = pickerToDisplay(txDueCollectionDate);
    const nextHistory = dueHistory.slice();

    if (pendingDue !== 0 || pendingCol !== 0) {
      if (pendingDue > 0 && !pendingDueDate) {
        onToast('Please pick a Due Date for this due amount.', 'error');
        return;
      }
      if (pendingCol > 0 && !pendingColDate) {
        onToast('Please pick a Due Collection Date for this collection.', 'error');
        return;
      }
      nextHistory.push({
        dueAmount: pendingDue,
        dueDate: pendingDueDate,
        dueCollection: pendingCol,
        dueCollectionDate: pendingColDate,
      });
    }

    const pendingTag = customTagInput.trim();
    const rawTags =
      pendingTag && !isAutoProprietorCategoryTag(pendingTag) ? [...tags, pendingTag] : tags;

    const cleanedMobile = mobileRaw.replace(/[\s\-()]/g, '');
    const cleanedTags = normalizeProprietorCustomTags(rawTags);
    onSaveProprietor(
      {
        name: trimmedName,
        shop: trimmedShop,
        address: trimmedAddress,
        mobile: cleanedMobile,
        ...(cleanedTags.length > 0 ? { tags: cleanedTags } : {}),
        dueHistory: nextHistory,
      },
      editIndex
    );
    closeFormImmediate();
  };

  const handlePrint = () => {
    const prevSize = pageSize;
    const prevPage = currentPage;
    setPageSize('all');
    setCurrentPage(1);
    setTimeout(() => {
      window.print();
      setPageSize(prevSize);
      setCurrentPage(prevPage);
    }, 300);
  };

  // Totals across all proprietors
  const allSummaries = proprietors.map(getProprietorSummary);
  const totalNetDueAll = allSummaries.reduce((s, x) => s + x.netDue, 0);
  const proprietorsWithDueCount = allSummaries.filter((x) => x.netDue > 0).length;

  // Build available tag filter options (automated categories + optional custom tags)
  const today = new Date();
  const tagCounts = new Map<string, number>();
  let untaggedCount = 0;
  proprietors.forEach((p) => {
    const { allTags } = getProprietorEffectiveTags(p, today);
    if (allTags.length === 0) {
      untaggedCount += 1;
    } else {
      allTags.forEach((t) => {
        tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      });
    }
  });

  const filterTags: string[] = [
    ...AUTO_PROPRIETOR_CATEGORIES.map((c) => c.label),
    ...Array.from(tagCounts.keys()).filter(
      (t) => !AUTO_PROPRIETOR_CATEGORIES.some((c) => c.label.toLowerCase() === t.toLowerCase())
    ),
  ];

  // Filter & A-Z sort
  const dueRecon = computeDueReconciliation(computed, proprietors);
  const overdueProprietors = proprietors.filter((p) => isProprietorOverdue30Plus(p, today));
  const overdueCount = overdueProprietors.length;

  const q = searchQuery.toLowerCase();
  const filtered = proprietors
    .filter((p) => {
      const { allTags: pTags } = getProprietorEffectiveTags(p, today);
      if (selectedTagFilter === 'overdue30') {
        if (!isProprietorOverdue30Plus(p, today)) return false;
      } else if (selectedTagFilter === 'untagged') {
        if (pTags.length > 0) return false;
      } else if (selectedTagFilter !== 'all') {
        if (!pTags.some((t) => t.toLowerCase() === selectedTagFilter.toLowerCase())) return false;
      }
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.shop || '').toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q) ||
        (p.mobile || '').toLowerCase().includes(q) ||
        pTags.some((t) => t.toLowerCase().includes(q))
      );
    })
    .slice()
    .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));

  const handleCopyReminder = async (p: Proprietor, realIdx: number) => {
    const daysSince = getProprietorOverdueDays(p, new Date());
    const msg = buildProprietorReminderMessage(p, daysSince);
    const ok = await copyTextToClipboard(msg);
    if (ok) {
      setCopiedIndex(realIdx);
      setTimeout(() => {
        setCopiedIndex((prev) => (prev === realIdx ? null : prev));
      }, 2200);
      onToast(`${p.name}-এর WhatsApp/SMS রিমাইন্ডার কপি হয়েছে!`, 'success');
    } else {
      onToast('Could not copy message automatically — please check browser clipboard permission.', 'error');
    }
  };

  const handleCopyAllOverdueReminders = async () => {
    const now = new Date();
    const list = overdueProprietors
      .slice()
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
    if (list.length === 0) return;
    const text = list
      .map((p, idx) => {
        const daysSince = getProprietorOverdueDays(p, now);
        const phoneLine = p.mobile ? ` (${p.mobile})` : '';
        return `${idx + 1}. ${p.name}${phoneLine}:\n${buildProprietorReminderMessage(p, daysSince)}`;
      })
      .join('\n\n---\n\n');
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2200);
      onToast(`${list.length} জন বকেয়া প্রোপ্রাইটরের WhatsApp/SMS মেসেজ কপি হয়েছে!`, 'success');
    } else {
      onToast('Could not copy messages automatically — please check browser clipboard permission.', 'error');
    }
  };

  const totalItems = filtered.length;
  const effectiveSize = pageSize === 'all' ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIdx = (safePage - 1) * effectiveSize;
  const pageData = pageSize === 'all' ? filtered : filtered.slice(startIdx, startIdx + effectiveSize);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const shownSummaries = filtered.map(getProprietorSummary);
  const totalDueSum = shownSummaries.reduce((s, x) => s + x.totalDue, 0);
  const totalCollectionSum = shownSummaries.reduce((s, x) => s + x.totalCollection, 0);
  const totalNetSum = shownSummaries.reduce((s, x) => s + x.netDue, 0);

  // Form transaction summary & live auto category
  const formAutoCategories = getProprietorAutoCategories({ dueHistory }, today);
  const formTotalDue = dueHistory.reduce((s, h) => s + (+(h.dueAmount || 0)), 0);
  const formTotalCol = dueHistory.reduce((s, h) => s + (+(h.dueCollection || 0)), 0);
  let formLastDueDate = '';
  let formLastDueObj: Date | null = null;
  dueHistory.forEach((h) => {
    if (h.dueDate) {
      const d = parseDisplayDate(h.dueDate);
      if (d && (!formLastDueObj || d > formLastDueObj)) {
        formLastDueObj = d;
        formLastDueDate = h.dueDate;
      }
    }
  });

  return (
    <div id="view-proprietors" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Due Proprietors</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-outline" onClick={handlePrint}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            Print
          </button>
        </div>
      </div>

      <div className="hero" style={{ padding: '26px 30px' }}>
        <div className="hero-row">
          <div>
            <div className="hero-label">Total due from proprietors</div>
            <div className="hero-value" style={{ fontSize: 38 }}>
              <span className="currency">৳</span>
              {totalNetDueAll.toLocaleString('en-IN')}
              <span
                className="hero-due-count"
                title="Number of proprietors with outstanding due"
              >
                ({proprietorsWithDueCount})
              </span>
            </div>
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-label">Proprietors listed</div>
              <div className="hero-stat-val">{proprietors.length}</div>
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
            <div className="add-trigger-title">Add a proprietor</div>
            <div className="add-trigger-sub">Record a shop owner with an outstanding due</div>
          </div>
        </div>
      ) : (
        <div className="ledger-form" ref={formRef}>
          <div className="form-head">
            <div>
              <div className="form-head-title">
                {editIndex >= 0 ? `Editing — ${name}` : 'New proprietor'}
              </div>
              <div className="form-head-sub">
                Fill in the shop details, then add one or more due transactions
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
              <label className="field-label">Proprietor Name</label>
              <input
                ref={nameInputRef}
                type="text"
                placeholder="e.g. Abdul Karim"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Shop Name</label>
              <input
                type="text"
                placeholder="e.g. Karim Store"
                value={shop}
                onChange={(e) => setShop(e.target.value)}
              />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="field-label">Shop Address</label>
              <input
                type="text"
                placeholder="e.g. 24 Market Road, Dhaka"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label">Mobile Number</label>
              <input
                type="tel"
                inputMode="tel"
                maxLength={18}
                placeholder="e.g. 01XXXXXXXXX"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
              />
              <div className="date-hint">Format: 01XXXXXXXXX (11 digits)</div>
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="field-label">Tag / Category (ক্যাটাগরি / লেবেল — স্বয়ংক্রিয়)</label>
              <div className="prop-tag-picker">
                <div className="prop-auto-cat-box">
                  <div className="prop-auto-cat-top">
                    <span className="prop-auto-cat-title">স্বয়ংক্রিয় ক্যাটাগরি:</span>
                    {formAutoCategories.length > 0 ? (
                      formAutoCategories.map((cat) => (
                        <React.Fragment key={cat.label}>
                          <span className={`prop-tag-badge tone-${cat.tone}`}>
                            <span className="prop-tag-dot" />
                            {cat.label}
                          </span>
                          <span className="prop-auto-cat-days">
                            (
                            {cat.basis === 'overdue'
                              ? `Last Due Date থেকে ${cat.days} দিন — ৪৫ দিনের মধ্যে পরিশোধযোগ্য`
                              : cat.basis === 'regular'
                                ? `Due 0 · ${cat.days} দিনে পরিশোধ`
                                : cat.basis === 'vip'
                                  ? `${cat.days} দিনে ৳২০,০০০+ পরিশোধ`
                                  : cat.basis === 'slow'
                                    ? `${cat.days} দিনে আংশিক একাধিক কিস্তিতে পরিশোধ`
                                    : cat.basis === 'risk'
                                      ? `Last Due Date থেকে ${cat.days} দিন — পরিশোধ হয়নি`
                                      : `${cat.days} দিন`}
                            )
                          </span>
                        </React.Fragment>
                      ))
                    ) : dueHistory.length > 0 ? (
                      <span className="prop-tag-empty">
                        {formTotalDue - formTotalCol <= 0
                          ? !formLastDueDate
                            ? 'কোনো বৈধ Due Date নেই — তারিখ দিলে ট্যাগ নির্ধারিত হবে'
                            : 'Due 0 — কিন্তু Last Due Date থেকে ৮ দিনের মধ্যে পরিশোধের তারিখ মেলেনি (বা Collection Date নেই)'
                          : formLastDueObj
                            ? `বর্তমান Due রয়েছে — Last Due Date (${formLastDueDate}) থেকে এখনও ৩০ দিন অতিক্রম হয়নি`
                            : 'কোনো বৈধ Due Date নেই — তারিখ দিলে ট্যাগ নির্ধারিত হবে'}
                      </span>
                    ) : (
                      <span className="prop-tag-empty">
                        লেনদেন যোগ করলে নিয়ম অনুযায়ী স্বয়ংক্রিয়ভাবে নির্ধারিত হবে
                      </span>
                    )}
                  </div>
                  <div className="prop-auto-cat-hint">
                    Over Due: পূর্ববর্তী Due পরিশোধ করে Last Due Date থেকে ৩১–৪৫ দিন বকেয়া · নিয়মিত পরিশোধকারী: Due 0 ও ৮ দিনে পরিশোধ · বিশ্বস্ত (VIP): ২০ দিনে ≥৳২০,০০০ পরিশোধ · ধীর পরিশোধকারী: ৩০ দিনে একাধিক আংশিক পরিশোধ · ঝুঁকিপূর্ণ: ৪৫+ দিন অপরিশোধিত
                  </div>
                </div>

                <div className="prop-tag-sub-label">ঐচ্ছিক অতিরিক্ত ট্যাগ (Optional Custom Tags):</div>
                <div className="prop-tag-presets">
                  {PROPRIETOR_TAG_PRESETS.map((preset) => {
                    const active = tags.some(
                      (t) => t.toLowerCase() === preset.label.toLowerCase()
                    );
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        className={`prop-tag-chip tone-${preset.tone}${active ? ' active' : ''}`}
                        onClick={() => toggleTag(preset.label)}
                      >
                        <span className="prop-tag-dot" />
                        {preset.label}
                        {active && (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                    );
                  })}
                  {tags
                    .filter(
                      (t) =>
                        !PROPRIETOR_TAG_PRESETS.some(
                          (p) => p.label.toLowerCase() === t.toLowerCase()
                        )
                    )
                    .map((customTag) => (
                      <button
                        key={customTag}
                        type="button"
                        className={`prop-tag-chip tone-${getProprietorTagTone(customTag)} active`}
                        onClick={() => toggleTag(customTag)}
                        title="Click to remove tag"
                      >
                        <span className="prop-tag-dot" />
                        {customTag}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    ))}
                </div>
                <div className="prop-tag-custom-row">
                  <input
                    type="text"
                    placeholder="Custom tag লিখুন (যেমন: হোলসেল, এলাকা-১)..."
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomTag();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleAddCustomTag}
                  >
                    + Add tag
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="due-tx-section">
            <div className="due-tx-header">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 8v4l3 3" />
                <circle cx="12" cy="12" r="10" />
              </svg>
              Due transactions
            </div>

            <div className="due-tx-list">
              {dueHistory.length === 0 ? (
                <div className="due-tx-empty">
                  No transactions added yet — use the fields below to add one.
                </div>
              ) : (
                dueHistory.map((h, i) => (
                  <div key={i} className="due-tx-row">
                    <div>
                      <span className="tx-label">Due Amount</span>
                      <span className="tx-val due">{fmtMoney(h.dueAmount)}</span>
                    </div>
                    <div>
                      <span className="tx-label">Due Date</span>
                      <span className="tx-val">{h.dueDate || '—'}</span>
                    </div>
                    <div>
                      <span className="tx-label">Collection</span>
                      <span className="tx-val collection">{fmtMoney(h.dueCollection)}</span>
                    </div>
                    <div>
                      <span className="tx-label">Collection Date</span>
                      <span className="tx-val">{h.dueCollectionDate || '—'}</span>
                    </div>
                    <div className="due-tx-actions">
                      <button
                        className="due-tx-edit"
                        onClick={() => handleEditTx(i)}
                        title="Edit this entry"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                      </button>
                      <button
                        className="due-tx-remove"
                        onClick={() => handleRemoveTx(i)}
                        title="Remove this entry"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))
              )}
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
                <label className="field-label">Due Collection Date</label>
                <input
                  type="date"
                  value={txDueCollectionDate}
                  onChange={(e) => setTxDueCollectionDate(e.target.value)}
                />
              </div>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <button
                  className="btn btn-outline"
                  onClick={handleAddTx}
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Add entry
                </button>
              </div>
            </div>

            <div className="due-tx-summary">
              <div className="due-tx-summary-item">
                <div className="due-tx-summary-label">Total Due</div>
                <div className="due-tx-summary-val due">{fmtMoney(formTotalDue)}</div>
              </div>
              <div className="due-tx-summary-item">
                <div className="due-tx-summary-label">Total Collection</div>
                <div className="due-tx-summary-val collection">{fmtMoney(formTotalCol)}</div>
              </div>
              <div className="due-tx-summary-item">
                <div className="due-tx-summary-label">Due Outstanding</div>
                <div
                  className={`due-tx-summary-val ${
                    formTotalDue - formTotalCol < 0 ? 'collection' : 'due'
                  }`}
                >
                  {fmtMoney(formTotalDue - formTotalCol)}
                </div>
              </div>
              <div className="due-tx-summary-item">
                <div className="due-tx-summary-label">Last Due Date</div>
                <div className="due-tx-summary-val">{formLastDueDate || '—'}</div>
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
              Save proprietor
            </button>
          </div>
        </div>
      )}

      <div className="sec-head">
        <div className="sec-title-group">
          <div className="sec-title">All proprietors</div>
          <div className="entries-pagesize">
            <label htmlFor="proprietor-pagesize-select">Show</label>
            <select
              id="proprietor-pagesize-select"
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
            <label htmlFor="proprietor-pagesize-select">entries</label>
          </div>
        </div>
        <div className="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search name, shop, mobile or tag…"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {!dueRecon.isMatched && (
        <div className="due-mismatch-alert">
          <div className="due-mismatch-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div>
            <div className="due-mismatch-title">
              বাকি হিসাবে গরমিল — পার্থক্য {fmtMoney(Math.abs(dueRecon.difference))}
            </div>
            <div className="due-mismatch-sub">
              Daily Entry Market Due ({fmtMoney(dueRecon.ledgerDueClosing)}) বনাম Due Proprietors মোট বাকি ({fmtMoney(dueRecon.proprietorsDueTotal)}) মিলছে না।{' '}
              {dueRecon.difference > 0
                ? 'সম্ভবত কোনো প্রোপ্রাইটরের বাকি এন্ট্রি করা বাকি আছে।'
                : 'সম্ভবত Daily Entry-তে আদায়/বাকি আপডেট বাদ পড়েছে।'}
            </div>
          </div>
        </div>
      )}

      {overdueCount > 0 && (
        <div className="overdue-reminder-bar">
          <div className="overdue-reminder-info">
            <div className="overdue-reminder-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </div>
            <div>
              <div className="overdue-reminder-title">
                WhatsApp / SMS Reminder — {overdueCount} proprietor{overdueCount === 1 ? '' : 's'} overdue 30+ days
              </div>
              <div className="overdue-reminder-sub">
                ৩০+ দিন বকেয়া থাকা প্রোপ্রাইটরদের জন্য নাম ও বাকির পরিমাণ বসানো মেসেজ এক ক্লিকে কপি করুন।
              </div>
            </div>
          </div>
          <div className="overdue-reminder-actions">
            <button
              type="button"
              className={`btn ${selectedTagFilter === 'overdue30' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setSelectedTagFilter(selectedTagFilter === 'overdue30' ? 'all' : 'overdue30');
                setCurrentPage(1);
              }}
            >
              {selectedTagFilter === 'overdue30'
                ? 'Showing 30+ Days Overdue'
                : `Show 30+ Days (${overdueCount})`}
            </button>
            <button
              type="button"
              className={`btn ${copiedAll ? 'btn-success' : 'btn-primary'}`}
              onClick={handleCopyAllOverdueReminders}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {copiedAll ? (
                  <polyline points="20 6 9 17 4 12" />
                ) : (
                  <>
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </>
                )}
              </svg>
              {copiedAll ? 'Copied All!' : `Copy All (${overdueCount})`}
            </button>
          </div>
        </div>
      )}

      {proprietors.length > 0 && (
        <div className="prop-tag-filter-bar">
          <div className="preset-chip-group">
            <button
              type="button"
              className={`preset-chip ${selectedTagFilter === 'all' ? 'active' : ''}`}
              onClick={() => {
                setSelectedTagFilter('all');
                setCurrentPage(1);
              }}
            >
              All ({proprietors.length})
            </button>
            {overdueCount > 0 && (
              <button
                type="button"
                className={`preset-chip prop-filter-chip tone-risk${
                  selectedTagFilter === 'overdue30' ? ' active' : ''
                }`}
                onClick={() => {
                  setSelectedTagFilter(selectedTagFilter === 'overdue30' ? 'all' : 'overdue30');
                  setCurrentPage(1);
                }}
              >
                <span className="prop-tag-dot" />
                30+ Days Overdue ({overdueCount})
              </button>
            )}
            {filterTags.map((tag) => {
              const count = tagCounts.get(tag) || 0;
              const isSelected = selectedTagFilter.toLowerCase() === tag.toLowerCase();
              const tone = getProprietorTagTone(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`preset-chip prop-filter-chip tone-${tone}${isSelected ? ' active' : ''}`}
                  onClick={() => {
                    setSelectedTagFilter(isSelected ? 'all' : tag);
                    setCurrentPage(1);
                  }}
                >
                  <span className="prop-tag-dot" />
                  {tag} ({count})
                </button>
              );
            })}
            {untaggedCount > 0 && (
              <button
                type="button"
                className={`preset-chip ${selectedTagFilter === 'untagged' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedTagFilter(selectedTagFilter === 'untagged' ? 'all' : 'untagged');
                  setCurrentPage(1);
                }}
              >
                Untagged ({untaggedCount})
              </button>
            )}
          </div>
        </div>
      )}

      <div className="table-card">
        <div className="table-scroll">
          <table className="history-table">
            <thead>
              <tr>
                <th className="left">Proprietor Name</th>
                <th className="left">Tag / Category</th>
                <th className="left">Shop Name</th>
                <th className="left">Shop Address</th>
                <th className="left">Mobile Number</th>
                <th className="left">Last Due Date</th>
                <th>Due Amount</th>
                <th>Due Collection</th>
                <th>Due Outstanding</th>
                <th className="left">Last Due Collection Date</th>
                <th className="left" style={{ borderLeft: '1px solid rgba(255,255,255,0.12)' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={11}
                    style={{
                      textAlign: 'center',
                      padding: 28,
                      color: 'var(--text-faint)',
                      fontStyle: 'italic',
                    }}
                  >
                    {proprietors.length === 0 ? 'No proprietors added yet.' : 'No matches found.'}
                  </td>
                </tr>
              ) : (
                pageData.map((p) => {
                  const realIdx = proprietors.indexOf(p);
                  const s = getProprietorSummary(p);
                  const { autoCategories, allTags: pTags } = getProprietorEffectiveTags(p, today);
                  const overdueDays = getProprietorOverdueDays(p, today);
                  const isOverdue30 = overdueDays !== null && overdueDays >= 30;
                  const isCopied = copiedIndex === realIdx;
                  const callUrl = buildProprietorCallUrl(p.mobile);
                  const waUrl = buildProprietorWhatsAppUrl(p, overdueDays);
                  return (
                    <tr key={`${p.name}-${realIdx}`}>
                      <td className="left">
                        <button
                          type="button"
                          className="prop-name-link"
                          onClick={() => onOpenProprietorDetail(realIdx)}
                          title="Click to view full transaction history & graphs"
                        >
                          <span>{p.name || ''}</span>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </button>
                      </td>
                      <td className="left prop-tag-cell">
                        {pTags.length === 0 ? (
                          <span className="prop-tag-empty">—</span>
                        ) : (
                          <div className="prop-tag-list">
                            {pTags.map((tag) => {
                              const matchedAuto = autoCategories.find((c) => c.label === tag);
                              const titleText = matchedAuto
                                ? matchedAuto.basis === 'overdue'
                                  ? `স্বয়ংক্রিয় ক্যাটাগরি (Last Due Date থেকে ${matchedAuto.days} দিন বকেয়া — ৪৫ দিনের মধ্যে পরিশোধযোগ্য) · ফিল্টার করতে ক্লিক করুন`
                                  : matchedAuto.basis === 'regular'
                                    ? `স্বয়ংক্রিয় ক্যাটাগরি (Due 0 ও ${matchedAuto.days} দিনে পরিশোধ) · ফিল্টার করতে ক্লিক করুন`
                                    : matchedAuto.basis === 'vip'
                                      ? `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিনে ≥৳২০,০০০ পরিশোধ) · ফিল্টার করতে ক্লিক করুন`
                                      : matchedAuto.basis === 'slow'
                                        ? `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিনে আংশিক একাধিক কিস্তিতে পরিশোধ) · ফিল্টার করতে ক্লিক করুন`
                                        : matchedAuto.basis === 'risk'
                                          ? `স্বয়ংক্রিয় ক্যাটাগরি (Last Due Date থেকে ${matchedAuto.days} দিন — ৪৫+ দিন অপরিশোধিত) · ফিল্টার করতে ক্লিক করুন`
                                          : `স্বয়ংক্রিয় ক্যাটাগরি (${matchedAuto.days} দিন) · ফিল্টার করতে ক্লিক করুন`
                                : `Filter by "${tag}"`;
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  className={`prop-tag-badge tone-${getProprietorTagTone(tag)}`}
                                  title={titleText}
                                  onClick={() => {
                                    setSelectedTagFilter((prev) =>
                                      prev.toLowerCase() === tag.toLowerCase() ? 'all' : tag
                                    );
                                    setCurrentPage(1);
                                  }}
                                >
                                  <span className="prop-tag-dot" />
                                  {tag}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="left">{p.shop || ''}</td>
                      <td className="left">{p.address || ''}</td>
                      <td className="left">
                        {callUrl && p.mobile ? (
                          <a
                            href={callUrl}
                            className="prop-mobile-link"
                            title={`সরাসরি কল করুন: ${p.mobile}`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                            </svg>
                            <span>{p.mobile}</span>
                          </a>
                        ) : (
                          p.mobile || <span className="prop-tag-empty">—</span>
                        )}
                      </td>
                      <td className="left">
                        <div className="prop-date-wrap">
                          <span>{s.lastDueDate || '—'}</span>
                          {isOverdue30 && (
                            <span
                              className="prop-overdue-pill"
                              title={`Overdue ${overdueDays} days since last due`}
                            >
                              {overdueDays}d+ overdue
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="cell-num">{fmtMoney(s.totalDue)}</td>
                      <td className="cell-num">{fmtMoney(s.totalCollection)}</td>
                      <td className={`cell-num ${numClass(s.netDue)}`}>{fmtMoney(s.netDue)}</td>
                      <td className="left">{s.lastCollectionDate || '—'}</td>
                      <td className="left">
                        <div className="row-actions">
                          {waUrl ? (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="action-btn whatsapp"
                              title={
                                s.netDue > 0
                                  ? 'WhatsApp-এ বকেয়া রিমাইন্ডার পাঠান'
                                  : 'WhatsApp চ্যাট খুলুন'
                              }
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                              </svg>
                            </a>
                          ) : isOverdue30 ? (
                            <button
                              type="button"
                              className="action-btn whatsapp disabled"
                              onClick={() =>
                                onToast(
                                  `${p.name}-এর মোবাইল নম্বর যোগ করা হয়নি — Edit করে নম্বর দিন।`,
                                  'error'
                                )
                              }
                              title="মোবাইল নম্বর নেই — WhatsApp খুলতে নম্বর দিন"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                              </svg>
                            </button>
                          ) : null}
                          {callUrl && (
                            <a
                              href={callUrl}
                              className="action-btn call"
                              title={`সরাসরি কল করুন (${p.mobile})`}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                              </svg>
                            </a>
                          )}
                          {isOverdue30 && (
                            <button
                              type="button"
                              className={`action-btn copy-reminder${isCopied ? ' copied' : ''}`}
                              onClick={() => handleCopyReminder(p, realIdx)}
                              title="Copy WhatsApp/SMS Reminder"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                {isCopied ? (
                                  <polyline points="20 6 9 17 4 12" />
                                ) : (
                                  <>
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                  </>
                                )}
                              </svg>
                              <span>{isCopied ? 'Copied' : 'Copy Msg'}</span>
                            </button>
                          )}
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
                              onClick={() => onRequestDeleteProprietor(realIdx)}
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
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totalDueSum)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totalCollectionSum)}
                  </td>
                  <td className="cell-num" style={{ color: 'white' }}>
                    {fmtMoney(totalNetSum)}
                  </td>
                  <td style={{ color: 'rgba(255,255,255,.5)' }}>—</td>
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
