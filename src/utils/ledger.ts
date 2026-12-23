import {
  AppMode,
  CalculatedFields,
  CashCheckEntry,
  ComputedLedgerRow,
  DisplaySlabRow,
  DueReconciliationSummary,
  DueTransaction,
  FinancialStatementStore,
  IncentiveRow,
  InsightItem,
  InvestorFundEntry,
  LedgerRow,
  MonthlyReportData,
  MonthlyStatementInputs,
  MonthlyTarget,
  PeriodMode,
  Proprietor,
  ProprietorAutoCategory,
  ProprietorSummary,
  ProprietorTagPreset,
  ProprietorTagTone,
  TrashItem,
  TrashItemType,
} from '../types/ledger';

export function getAppMode(): AppMode {
  if (typeof window !== 'undefined') {
    const wMode = (window as { __RATNA_MODE__?: string }).__RATNA_MODE__;
    if (wMode === 'viewer' || wMode === 'owner') return wMode;
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'viewer') return 'viewer';
  }
  return 'owner';
}

export const STORAGE_KEY = 'ratna_ledger_v2';
export const PROPRIETOR_STORAGE_KEY = 'ratna_proprietors_v1';
export const INCENTIVE_STORAGE_KEY = 'ratna_incentive_v1';
export const DISPLAY_SLAB_STORAGE_KEY = 'ratna_display_slab_v1';
export const OPENING_CASH_KEY = 'ratna_opening_cash_v1';
export const OPENING_STOCK_KEY = 'ratna_opening_stock_v1';
export const INVESTOR_FUND_KEY = 'ratna_investor_fund_v1';
export const MONTHLY_TARGET_KEY = 'ratna_monthly_targets_v1';
export const BACKUP_REMINDER_KEY = 'ratna_last_full_backup_v1';
export const INSIGHTS_LASTGEN_KEY = 'ratna_insights_lastgen_v1';
export const DARK_MODE_KEY = 'ratna_dark_mode_v1';
export const TRASH_STORAGE_KEY = 'ratna_trash_v1';
export const CASH_CHECK_STORAGE_KEY = 'ratna_cash_checks_v1';
export const BS_EXTRAS_KEY = 'ratna_bs_extras_v1';
export const TRASH_RETENTION_DAYS = 7;
export const BDT_DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1] as const;

export const MONTH_NAMES_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const SEED_DATA: LedgerRow[] = [
  { date: '01/06/2026', C: 0, F: 0, H: 520, J: 0, L: 0, M: 0, N: 0, P: '' },
  { date: '02/06/2026', C: 22621, F: 0, H: 470, J: 0, L: 0, M: 0, N: 0, P: '' },
  { date: '03/06/2026', C: 49204, F: 0, H: 1230, J: 18710, L: 0, M: 0, N: 0, P: '' },
  { date: '04/06/2026', C: 16012, F: 0, H: 1100, J: 0, L: 0, M: 0, N: 0, P: '' },
  { date: '06/06/2026', C: 13291, F: 0, H: 700, J: 1900, L: 0, M: 0, N: 0, P: '' },
  { date: '07/06/2026', C: 33766, F: 1900, H: 1455, J: 6000, L: 0, M: 0, N: 0, P: '' },
  { date: '08/06/2026', C: 66801, F: 0, H: 1560, J: 11409, L: 0, M: 3500, N: 0, P: '' },
  { date: '09/06/2026', C: 47771, F: 24445, H: 1350, J: 583, L: 0, M: 0, N: 0, P: '' },
  { date: '10/06/2026', C: 39529, F: 0, H: 1890, J: 4076, L: 100000, M: 3400, N: 0, P: 'chair purcch' },
  { date: '11/06/2026', C: 56552, F: 583, H: 780, J: 7694, L: 0, M: 0, N: 0, P: '' },
  { date: '13/06/2026', C: 36945, F: 14774, H: 1350, J: 8512, L: 0, M: 0, N: 0, P: '' },
  { date: '14/06/2026', C: 59804, F: 4472, H: 1080, J: 4541, L: 100000, M: 0, N: 0, P: '' },
];

export function loadLedgerData(): LedgerRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupt storage
  }
  return JSON.parse(JSON.stringify(SEED_DATA));
}

export const AUTO_PROPRIETOR_CATEGORIES: ProprietorTagPreset[] = [
  { label: 'নিয়মিত পরিশোধকারী', tone: 'good' },
  { label: 'বিশ্বস্ত (VIP)', tone: 'vip' },
  { label: 'ধীর পরিশোধকারী', tone: 'watch' },
  { label: 'Over Due', tone: 'risk' },
  { label: 'ঝুঁকিপূর্ণ', tone: 'high-risk' },
];

export const PROPRIETOR_TAG_PRESETS: ProprietorTagPreset[] = [];

const AUTO_CATEGORY_LABELS_LOWER = new Set([
  'নিয়মিত পরিশোধকারী',
  'ধীর পরিশোধকারী',
  'ধীর পরিশোধ',
  'over due',
  'overdue',
  'ঝুঁকিপূর্ণ',
  'উচ্চ ঝুঁকিপূর্ণ',
  'uccho ঝুঁকিপূর্ণ',
  'বিশ্বস্ত (vip)',
  'বিশ্বস্ত / vip',
  'নতুন দোকান',
]);

export function isAutoProprietorCategoryTag(tag: string): boolean {
  return AUTO_CATEGORY_LABELS_LOWER.has((tag || '').normalize('NFC').trim().toLowerCase());
}

export function normalizeProprietorTags(rawTags: unknown): string[] {
  const arr = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string' && rawTags.trim()
      ? [rawTags]
      : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  arr.forEach((t) => {
    if (typeof t !== 'string') return;
    const trimmed = t.normalize('NFC').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      clean.push(trimmed);
    }
  });
  return clean;
}

export function normalizeProprietorCustomTags(rawTags: unknown): string[] {
  return normalizeProprietorTags(rawTags).filter((t) => !isAutoProprietorCategoryTag(t));
}

export function getProprietorTagTone(tag: string): ProprietorTagTone {
  const trimmed = (tag || '').normalize('NFC').trim();
  const autoPreset = AUTO_PROPRIETOR_CATEGORIES.find(
    (p) => p.label.normalize('NFC').toLowerCase() === trimmed.toLowerCase()
  );
  if (autoPreset) return autoPreset.tone;
  const preset = PROPRIETOR_TAG_PRESETS.find((p) => p.label === trimmed);
  if (preset) return preset.tone;
  const lower = trimmed.toLowerCase();
  if (/উচ্চ\s*ঝুঁকি|uccho\s*ঝুঁকি|high[\s-]*risk|ঝুঁকি/.test(lower)) return 'high-risk';
  if (/over\s*due|risk|বকেয়া|bad|defaulter/.test(lower)) return 'risk';
  if (/নিয়মিত|regular|ভালো|good|prompt|on-time/.test(lower)) return 'good';
  if (/ধীর|slow|watch|delayed|late/.test(lower)) return 'watch';
  if (/vip|বিশ্বস্ত|trusted|priority|prime/.test(lower)) return 'vip';
  return 'neutral';
}

export function loadProprietorsData(): Proprietor[] {
  let list: Array<
    Proprietor & { due?: number; dueCollection?: number; dueDate?: string; category?: string }
  > = [];
  try {
    const raw = localStorage.getItem(PROPRIETOR_STORAGE_KEY);
    if (raw) list = JSON.parse(raw);
  } catch {
    // ignore
  }
  let migrated = false;
  const normalized: Proprietor[] = list.map((p) => {
    const tags = normalizeProprietorTags(p.tags !== undefined ? p.tags : p.category);
    if (!Array.isArray(p.dueHistory)) {
      const hist: DueTransaction[] = [];
      if ((+(p.due || 0)) > 0 || (+(p.dueCollection || 0)) > 0 || p.dueDate) {
        hist.push({
          dueAmount: +(p.due || 0),
          dueDate: p.dueDate || '',
          dueCollection: +(p.dueCollection || 0),
          dueCollectionDate: '',
        });
      }
      migrated = true;
      return {
        name: p.name || '',
        shop: p.shop || '',
        address: p.address || '',
        mobile: p.mobile || '',
        ...(tags.length > 0 ? { tags } : {}),
        dueHistory: hist,
      };
    }
    if (tags.length > 0) {
      return {
        name: p.name || '',
        shop: p.shop || '',
        address: p.address || '',
        mobile: p.mobile || '',
        tags,
        dueHistory: p.dueHistory,
      };
    }
    const rest: Proprietor = {
      name: p.name || '',
      shop: p.shop || '',
      address: p.address || '',
      mobile: p.mobile || '',
      dueHistory: p.dueHistory,
    };
    return rest;
  });
  if (migrated) {
    try {
      localStorage.setItem(PROPRIETOR_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore
    }
  }
  return normalized;
}

export function loadIncentiveData(): IncentiveRow[] {
  try {
    const raw = localStorage.getItem(INCENTIVE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function loadDisplaySlabData(): DisplaySlabRow[] {
  try {
    const raw = localStorage.getItem(DISPLAY_SLAB_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r === 'object' && 'date' in r)
      .map((r, i) => ({
        id: typeof r.id === 'string' && r.id ? r.id : `slab_${i}_${String(r.date || '')}`,
        date: String(r.date || ''),
        ...(typeof r.month === 'string' && r.month ? { month: r.month } : {}),
        adjustment: Number(r.adjustment) || 0,
      }));
  } catch {
    return [];
  }
}

export function loadOpeningCash(): number {
  const v = Number(localStorage.getItem(OPENING_CASH_KEY));
  return isFinite(v) ? v : 0;
}

export function loadOpeningStock(): number {
  const v = Number(localStorage.getItem(OPENING_STOCK_KEY));
  return isFinite(v) ? v : 0;
}

export function getSignedInvestorFundAmount(f: Pick<InvestorFundEntry, 'amount' | 'type'>): number {
  const amt = +(f.amount || 0);
  return f.type === 'given' ? amt : -amt;
}

export function loadInvestorFunds(): InvestorFundEntry[] {
  try {
    const raw = localStorage.getItem(INVESTOR_FUND_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((f) => f && typeof f === 'object' && 'date' in f)
      .map((f, i) => ({
        id: typeof f.id === 'string' && f.id ? f.id : `inv_${i}_${String(f.date || '')}`,
        date: String(f.date || ''),
        amount: +(f.amount || 0),
        note: typeof f.note === 'string' ? f.note : '',
        ...(f.type === 'given' ? { type: 'given' as const } : {}),
      }));
  } catch {
    return [];
  }
}

export function loadMonthlyTargets(): Record<string, MonthlyTarget> {
  try {
    return JSON.parse(localStorage.getItem(MONTHLY_TARGET_KEY) || '{}');
  } catch {
    return {};
  }
}

export function loadFinancialStatementStore(): FinancialStatementStore {
  try {
    const raw = localStorage.getItem(BS_EXTRAS_KEY);
    if (!raw) return { byMonth: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const byMonth =
        parsed.byMonth && typeof parsed.byMonth === 'object' && !Array.isArray(parsed.byMonth)
          ? parsed.byMonth
          : {};
      return {
        byMonth,
        ...(typeof parsed.cashAtBank === 'string' ? { cashAtBank: parsed.cashAtBank } : {}),
        ...(typeof parsed.deliveryVanExtra === 'string'
          ? { deliveryVanExtra: parsed.deliveryVanExtra }
          : {}),
        ...(typeof parsed.businessName === 'string' ? { businessName: parsed.businessName } : {}),
      };
    }
  } catch {
    // ignore corrupt storage
  }
  return { byMonth: {} };
}

export function purgeExpiredTrash(items: TrashItem[], nowMs = Date.now()): TrashItem[] {
  return items.filter((item) => {
    if (!item || typeof item !== 'object' || !item.expiresAt) return false;
    const exp = new Date(item.expiresAt).getTime();
    return isFinite(exp) && exp > nowMs;
  });
}

export function loadTrashData(): TrashItem[] {
  try {
    const raw = localStorage.getItem(TRASH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const active = purgeExpiredTrash(parsed);
    if (active.length !== parsed.length) {
      localStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(active));
    }
    return active;
  } catch {
    return [];
  }
}

export function loadCashChecks(): CashCheckEntry[] {
  try {
    const raw = localStorage.getItem(CASH_CHECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((c) => c && typeof c === 'object' && 'expectedCash' in c && 'countedCash' in c)
      .map((c, idx) => {
        const expectedCash = Number(c.expectedCash) || 0;
        const countedCash = Number(c.countedCash) || 0;
        return {
          id: typeof c.id === 'string' && c.id ? c.id : `chk_${idx}_${String(c.date || '')}`,
          date: String(c.date || ''),
          checkedAt: typeof c.checkedAt === 'string' ? c.checkedAt : new Date().toISOString(),
          expectedCash,
          countedCash,
          difference: countedCash - expectedCash,
          denominations:
            c.denominations && typeof c.denominations === 'object' ? c.denominations : undefined,
          note: typeof c.note === 'string' ? c.note : '',
        };
      });
  } catch {
    return [];
  }
}

export function computeDueReconciliation(
  computed: ComputedLedgerRow[],
  proprietors: Proprietor[]
): DueReconciliationSummary {
  const ledgerDueClosing = computed.length > 0 ? computed[computed.length - 1].K : 0;
  const proprietorsDueTotal = proprietors.reduce(
    (s, p) => s + getProprietorSummary(p).netDue,
    0
  );
  const difference = ledgerDueClosing - proprietorsDueTotal;
  return {
    ledgerDueClosing,
    proprietorsDueTotal,
    difference,
    isMatched: difference === 0,
  };
}

export function createTrashItem(
  type: TrashItemType,
  label: string,
  summary: string,
  payload: TrashItem['payload']
): TrashItem {
  const now = Date.now();
  const expiresMs = now + TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return {
    id: `trash_${now}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    deletedAt: new Date(now).toISOString(),
    expiresAt: new Date(expiresMs).toISOString(),
    label,
    summary,
    payload,
  };
}

export function formatTrashTimeLeft(expiresAt: string): string {
  const msLeft = new Date(expiresAt).getTime() - Date.now();
  if (msLeft <= 0) return 'Expired';
  const hoursLeft = Math.ceil(msLeft / (1000 * 60 * 60));
  if (hoursLeft < 24) return `${hoursLeft} hour${hoursLeft === 1 ? '' : 's'} left`;
  const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
}

export function calcRow(
  row: Partial<LedgerRow>,
  prevCalc: CalculatedFields | null,
  openingCash: number,
  extraInvestorFund = 0,
  openingStock = 0,
  stockStartedBefore = openingStock !== 0
): CalculatedFields {
  const C = +(row.C || 0);
  const Q = +(row.Q || 0);
  const F = +(row.F || 0);
  const H = +(row.H || 0);
  const J = +(row.J || 0);
  const L = +(row.L || 0);
  const M = +(row.M || 0);
  const R = +(row.R || 0);
  const legacyProductStock = +(row.productStock || 0);
  const productReceived = +(row.productReceived || 0);

  const N = Math.round(C * 0.044);
  const prevK = prevCalc ? prevCalc.K : 0;
  const D = prevK + C;
  const E = C - J;
  const G = E + F;
  const I = G - H;
  const K = prevK - F + J;
  const prevO = prevCalc ? prevCalc.O : openingCash;
  const O = prevO + I - L - M - R + extraInvestorFund;

  let currentProductStock = 0;
  if (stockStartedBefore) {
    const prevStock = prevCalc ? prevCalc.currentProductStock : openingStock;
    currentProductStock = prevStock - C + productReceived - Q;
  } else if (legacyProductStock > 0) {
    currentProductStock = legacyProductStock - C + productReceived - Q;
  } else if (productReceived > 0 || Q !== 0) {
    currentProductStock = productReceived - C - Q;
  }

  return { D, E, G, I, K, N, O, currentProductStock };
}

export function recalcAll(
  rows: LedgerRow[],
  openingCash: number,
  investorFunds: InvestorFundEntry[] = [],
  openingStock = 0
): ComputedLedgerRow[] {
  const consumed = new Set<number>();
  let prevCalc: CalculatedFields | null = null;
  let stockStarted = openingStock !== 0;

  return rows.map((row) => {
    const rowDate = parseDisplayDate(row.date);
    let extraFund = 0;
    if (rowDate) {
      investorFunds.forEach((f, idx) => {
        if (consumed.has(idx)) return;
        const fDate = parseDisplayDate(f.date);
        if (fDate && fDate <= rowDate) {
          extraFund += getSignedInvestorFundAmount(f);
          consumed.add(idx);
        }
      });
    }
    const calc = calcRow(row, prevCalc, openingCash, extraFund, openingStock, stockStarted);
    if (
      !stockStarted &&
      (+(row.productStock || 0) > 0 || +(row.productReceived || 0) > 0 || +(row.Q || 0) !== 0)
    ) {
      stockStarted = true;
    }
    prevCalc = calc;
    return { ...row, ...calc };
  });
}

export function getCurrentClosingCash(
  computed: ComputedLedgerRow[],
  openingCash: number,
  investorFunds: InvestorFundEntry[] = []
): number {
  if (computed.length === 0) {
    return openingCash + investorFunds.reduce((s, f) => s + getSignedInvestorFundAmount(f), 0);
  }
  const lastRow = computed[computed.length - 1];
  const lastDate = parseDisplayDate(lastRow.date);
  const postLedgerFunds = investorFunds.reduce((s, f) => {
    const fd = parseDisplayDate(f.date);
    if (!lastDate || !fd || fd > lastDate) {
      return s + getSignedInvestorFundAmount(f);
    }
    return s;
  }, 0);
  return lastRow.O + postLedgerFunds;
}

export function getApplicableFundsForPreview(
  investorFunds: InvestorFundEntry[],
  prevDateStr: string | null,
  curDateStr: string
): number {
  const curDate = parseDisplayDate(curDateStr);
  if (!curDate) return 0;
  const prevDate = prevDateStr ? parseDisplayDate(prevDateStr) : null;
  return investorFunds.reduce((s, f) => {
    const fd = parseDisplayDate(f.date);
    if (!fd) return s;
    if (fd <= curDate && (!prevDate || fd > prevDate)) {
      return s + getSignedInvestorFundAmount(f);
    }
    return s;
  }, 0);
}

export interface PostLedgerFundRow {
  fund: InvestorFundEntry;
  signedAmount: number;
  runningClosingCash: number;
}

export function getPostLedgerFundAdjustments(
  computed: ComputedLedgerRow[],
  investorFunds: InvestorFundEntry[] = [],
  openingCash = 0,
  from: Date | null = null,
  to: Date | null = null
): {
  filteredLedger: ComputedLedgerRow[];
  trailingFunds: PostLedgerFundRow[];
  closingCash: number;
} {
  const hasFilter = !!(from || to);
  const sortedFunds = sortRowsChronologically(investorFunds);
  const inRange = (d: Date | null) => {
    if (!hasFilter) return true;
    if (!d) return false;
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  };

  const filteredLedger = hasFilter
    ? computed.filter((r) => inRange(parseDisplayDate(r.date)))
    : computed;

  if (!hasFilter) {
    const lastRow = computed.length > 0 ? computed[computed.length - 1] : null;
    const lastDate = lastRow ? parseDisplayDate(lastRow.date) : null;
    let running = lastRow ? lastRow.O : openingCash;
    const trailingFunds: PostLedgerFundRow[] = [];

    sortedFunds.forEach((f) => {
      const fd = parseDisplayDate(f.date);
      if (!lastDate || !fd || fd > lastDate) {
        const signedAmount = getSignedInvestorFundAmount(f);
        running += signedAmount;
        trailingFunds.push({ fund: f, signedAmount, runningClosingCash: running });
      }
    });

    return { filteredLedger, trailingFunds, closingCash: running };
  }

  const rowsUpToTo = to
    ? computed.filter((r) => {
        const d = parseDisplayDate(r.date);
        return d !== null && d <= to;
      })
    : computed;

  const anchorRow = rowsUpToTo.length > 0 ? rowsUpToTo[rowsUpToTo.length - 1] : null;
  const anchorDate = anchorRow ? parseDisplayDate(anchorRow.date) : null;
  let running = anchorRow ? anchorRow.O : openingCash;

  sortedFunds.forEach((f) => {
    const fd = parseDisplayDate(f.date);
    if (!fd) return;
    if (from && fd < from && (!anchorDate || fd > anchorDate)) {
      running += getSignedInvestorFundAmount(f);
    }
  });

  const trailingFunds: PostLedgerFundRow[] = [];
  sortedFunds.forEach((f) => {
    const fd = parseDisplayDate(f.date);
    if (!inRange(fd)) return;
    if (!anchorDate || (fd && fd > anchorDate)) {
      const signedAmount = getSignedInvestorFundAmount(f);
      running += signedAmount;
      trailingFunds.push({ fund: f, signedAmount, runningClosingCash: running });
    }
  });

  return { filteredLedger, trailingFunds, closingCash: running };
}

export function fmt(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (isNaN(n)) return String(v);
  return n.toLocaleString('en-IN');
}

export function fmtMoney(v: number | string | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (isNaN(n)) return String(v);
  const sign = n < 0 ? '−' : '';
  return `${sign}৳${Math.abs(n).toLocaleString('en-IN')}`;
}

export function numClass(n: number): string {
  return n < 0 ? 'neg' : n > 0 ? 'pos' : '';
}

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function toAsciiDigits(str: string): string {
  return str.replace(/[০-৯]/g, (ch) => String(BENGALI_DIGITS.indexOf(ch)));
}

export function parseDisplayDate(displayDate?: string): Date | null {
  if (!displayDate) return null;
  const trimmed = toAsciiDigits(displayDate).trim();
  if (!trimmed) return null;
  if (/^\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split(/\s*[\/.\-]\s*/).map(Number);
    if (!d || !m || !y || m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    if (
      Number.isNaN(dt.getTime()) ||
      dt.getFullYear() !== y ||
      dt.getMonth() !== m - 1 ||
      dt.getDate() !== d
    ) {
      return null;
    }
    return dt;
  }
  const parts = trimmed.split(/\s*[\/.\-]\s*/);
  if (parts.length !== 3) return null;
  const [dRaw, mRaw, yRaw] = parts;
  const d = Number(dRaw);
  const m = Number(mRaw);
  let y = Number(yRaw);
  if (!d || !m || Number.isNaN(y) || m < 1 || m > 12 || d < 1 || d > 31) return null;
  if (yRaw.trim().length === 2 || (y >= 0 && y < 100)) {
    y = 2000 + y;
  }
  const dt = new Date(y, m - 1, d);
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getFullYear() !== y ||
    dt.getMonth() !== m - 1 ||
    dt.getDate() !== d
  ) {
    return null;
  }
  return dt;
}

export function pickerToDisplay(pickerVal: string): string {
  if (!pickerVal) return '';
  const [y, m, d] = pickerVal.split('-');
  return `${d}/${m}/${y}`;
}

export function dateToPickerFormat(displayDate: string): string {
  if (!displayDate) return '';
  const dt = parseDisplayDate(displayDate);
  if (!dt) return '';
  const y = String(dt.getFullYear());
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDisplayDate(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}

export function getCurrentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isSameLocalDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isFridayMandatoryBackupPending(
  lastFullBackup: string | null,
  appMode: AppMode,
  hasAnyBackupData: boolean,
  now = new Date()
): boolean {
  if (appMode !== 'owner') return false;
  if (!hasAnyBackupData) return false;
  if (now.getDay() !== 5) return false; // 5 = Friday
  if (!lastFullBackup) return true;
  const lastDate = new Date(lastFullBackup);
  if (Number.isNaN(lastDate.getTime())) return true;
  return !isSameLocalDate(lastDate, now);
}

export function formatIncentiveMonth(monthVal: string): string {
  if (!monthVal) return '';
  const [y, m] = monthVal.split('-');
  return `${MONTH_NAMES_FULL[+m - 1] || ''} ${y}`;
}

export function sortRowsChronologically<T extends { date: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => {
    const da = parseDisplayDate(a.date);
    const db = parseDisplayDate(b.date);
    if (!da || !db) return 0;
    return da.getTime() - db.getTime();
  });
}

export function getProprietorSummary(p: Proprietor): ProprietorSummary {
  const history = Array.isArray(p.dueHistory) ? p.dueHistory : [];
  let totalDue = 0;
  let totalCollection = 0;
  let lastDueDate = '';
  let lastDueDateObj: Date | null = null;
  let lastCollectionDate = '';
  let lastCollectionDateObj: Date | null = null;

  history.forEach((h) => {
    totalDue += +(h.dueAmount || 0);
    totalCollection += +(h.dueCollection || 0);
    if (h.dueDate) {
      const d = parseDisplayDate(h.dueDate);
      if (d && (!lastDueDateObj || d > lastDueDateObj)) {
        lastDueDateObj = d;
        lastDueDate = h.dueDate;
      }
    }
    if (h.dueCollectionDate) {
      const cd = parseDisplayDate(h.dueCollectionDate);
      if (cd && (!lastCollectionDateObj || cd > lastCollectionDateObj)) {
        lastCollectionDateObj = cd;
        lastCollectionDate = h.dueCollectionDate;
      }
    }
  });

  return {
    totalDue,
    totalCollection,
    netDue: totalDue - totalCollection,
    lastDueDate,
    lastCollectionDate,
  };
}

const DAY_MS = 1000 * 60 * 60 * 24;

function toUtcDayMs(d: Date): number {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

export interface ProprietorFifoDueStats {
  settledAvgDays: number | null;
  settledMaxDays: number | null;
  maxOpenDays: number | null;
  totalDue: number;
  totalCollection: number;
  netDue: number;
  dueEntryCount: number;
  hasPartialSettlement: boolean;
  clearedVipDue: boolean;
  clearedVipDays: number | null;
  hasOnlySameDayPayment: boolean;
}

export function computeProprietorFifoDueStats(
  dueHistory: DueTransaction[] | undefined,
  today = new Date()
): ProprietorFifoDueStats {
  const history = Array.isArray(dueHistory) ? dueHistory : [];
  if (history.length === 0) {
    return {
      settledAvgDays: null,
      settledMaxDays: null,
      maxOpenDays: null,
      totalDue: 0,
      totalCollection: 0,
      netDue: 0,
      dueEntryCount: 0,
      hasPartialSettlement: false,
      clearedVipDue: false,
      clearedVipDays: null,
      hasOnlySameDayPayment: false,
    };
  }

  const dueQueue: Array<{ remaining: number; dateMs: number | null; seq: number }> = [];
  const colQueue: Array<{ remaining: number; dateMs: number | null; seq: number }> = [];
  let totalDue = 0;
  let totalCollection = 0;
  let dueEntryCount = 0;

  history.forEach((h, idx) => {
    const dueAmt = +(h.dueAmount || 0);
    const colAmt = +(h.dueCollection || 0);
    if (dueAmt > 0) {
      totalDue += dueAmt;
      dueEntryCount += 1;
      const d = parseDisplayDate(h.dueDate);
      dueQueue.push({ remaining: dueAmt, dateMs: d ? toUtcDayMs(d) : null, seq: idx });
    }
    if (colAmt > 0) {
      totalCollection += colAmt;
      const cd = parseDisplayDate(h.dueCollectionDate);
      colQueue.push({ remaining: colAmt, dateMs: cd ? toUtcDayMs(cd) : null, seq: idx });
    }
  });

  const netDue = Math.abs(totalDue - totalCollection) < 1e-6 ? 0 : totalDue - totalCollection;
  if (dueQueue.length === 0) {
    return {
      settledAvgDays: null,
      settledMaxDays: null,
      maxOpenDays: null,
      totalDue,
      totalCollection,
      netDue,
      dueEntryCount,
      hasPartialSettlement: false,
      clearedVipDue: false,
      clearedVipDays: null,
      hasOnlySameDayPayment: false,
    };
  }

  const sortByDate = (a: { dateMs: number | null; seq: number }, b: { dateMs: number | null; seq: number }) => {
    if (a.dateMs !== null && b.dateMs !== null && a.dateMs !== b.dateMs) {
      return a.dateMs - b.dateMs;
    }
    if (a.dateMs !== null && b.dateMs === null) return -1;
    if (a.dateMs === null && b.dateMs !== null) return 1;
    return a.seq - b.seq;
  };

  dueQueue.sort(sortByDate);
  colQueue.sort(sortByDate);

  // Track chronological zero-balance clearance milestones for VIP retention
  const timelineEvents: Array<{
    kind: 'due' | 'col';
    amt: number;
    dateMs: number | null;
    seq: number;
  }> = [
    ...dueQueue.map((d) => ({ kind: 'due' as const, amt: d.remaining, dateMs: d.dateMs, seq: d.seq })),
    ...colQueue.map((c) => ({ kind: 'col' as const, amt: c.remaining, dateMs: c.dateMs, seq: c.seq })),
  ].sort((a, b) => {
    if (a.dateMs !== null && b.dateMs !== null && a.dateMs !== b.dateMs) {
      return a.dateMs - b.dateMs;
    }
    if (a.dateMs !== null && b.dateMs === null) return -1;
    if (a.dateMs === null && b.dateMs !== null) return 1;
    if (a.kind !== b.kind) return a.kind === 'due' ? -1 : 1;
    return a.seq - b.seq;
  });

  let tlRunning = 0;
  let tlCumDue = 0;
  let tlSettledMaxDays: number | null = null;
  let clearedVipDue = false;
  let clearedVipDays: number | null = null;
  const tlDues: Array<{ remaining: number; dateMs: number | null }> = [];
  let tlDi = 0;

  timelineEvents.forEach((ev) => {
    if (ev.kind === 'due') {
      tlRunning += ev.amt;
      tlCumDue += ev.amt;
      tlDues.push({ remaining: ev.amt, dateMs: ev.dateMs });
    } else {
      tlRunning -= ev.amt;
      let colRem = ev.amt;
      while (colRem > 1e-6 && tlDi < tlDues.length) {
        const dItem = tlDues[tlDi];
        const m = Math.min(dItem.remaining, colRem);
        if (m > 0 && dItem.dateMs !== null && ev.dateMs !== null) {
          const days = Math.max(0, Math.round((ev.dateMs - dItem.dateMs) / DAY_MS));
          if (tlSettledMaxDays === null || days > tlSettledMaxDays) {
            tlSettledMaxDays = days;
          }
        }
        dItem.remaining -= m;
        colRem -= m;
        if (dItem.remaining <= 1e-6) tlDi += 1;
      }
      if (
        tlRunning <= 1e-6 &&
        tlCumDue >= 10000 &&
        tlSettledMaxDays !== null &&
        tlSettledMaxDays <= 20
      ) {
        clearedVipDue = true;
        clearedVipDays = tlSettledMaxDays;
      }
    }
  });

  let di = 0;
  let ci = 0;
  let weightedDaysSum = 0;
  let settledWeightSum = 0;
  let settledMaxDays: number | null = null;
  let hasPartialSettlement = false;
  let anyLaterDayPayment = false;

  while (di < dueQueue.length && ci < colQueue.length) {
    const dItem = dueQueue[di];
    const cItem = colQueue[ci];
    const matched = Math.min(dItem.remaining, cItem.remaining);
    if (matched > 0 && matched < dItem.remaining - 1e-6) {
      hasPartialSettlement = true;
    }
    if (matched > 0 && dItem.dateMs !== null && cItem.dateMs !== null) {
      const daysToPay = Math.max(0, Math.round((cItem.dateMs - dItem.dateMs) / DAY_MS));
      if (daysToPay > 0) anyLaterDayPayment = true;
      weightedDaysSum += matched * daysToPay;
      settledWeightSum += matched;
      if (settledMaxDays === null || daysToPay > settledMaxDays) {
        settledMaxDays = daysToPay;
      }
    }
    dItem.remaining -= matched;
    cItem.remaining -= matched;
    if (dItem.remaining <= 1e-6) di += 1;
    if (cItem.remaining <= 1e-6) ci += 1;
  }

  const todayStart = toUtcDayMs(today);
  let maxOpenDays: number | null = null;
  for (let i = di; i < dueQueue.length; i++) {
    const dItem = dueQueue[i];
    if (dItem.remaining > 1e-6 && dItem.dateMs !== null) {
      const openDays = Math.max(0, Math.floor((todayStart - dItem.dateMs) / DAY_MS));
      if (maxOpenDays === null || openDays > maxOpenDays) {
        maxOpenDays = openDays;
      }
    }
  }

  const settledAvgDays =
    settledWeightSum > 0 ? Math.round(weightedDaysSum / settledWeightSum) : null;
  const hasOnlySameDayPayment =
    totalCollection > 0 && netDue > 0 && settledMaxDays === 0 && !anyLaterDayPayment;

  return {
    settledAvgDays,
    settledMaxDays,
    maxOpenDays,
    totalDue,
    totalCollection,
    netDue,
    dueEntryCount,
    hasPartialSettlement,
    clearedVipDue,
    clearedVipDays,
    hasOnlySameDayPayment,
  };
}

export function classifyProprietorDays(days: number): { label: string; tone: ProprietorTagTone } {
  if (days <= 8) return { label: 'নিয়মিত পরিশোধকারী', tone: 'good' };
  if (days <= 30) return { label: 'ধীর পরিশোধকারী', tone: 'watch' };
  if (days <= 45) return { label: 'Over Due', tone: 'risk' };
  return { label: 'ঝুঁকিপূর্ণ', tone: 'high-risk' };
}

export function getProprietorAutoCategories(
  p: Pick<Proprietor, 'dueHistory'>,
  today = new Date()
): ProprietorAutoCategory[] {
  const history = Array.isArray(p.dueHistory) ? p.dueHistory : [];
  if (history.length === 0) return [];

  const dues: Array<{ amount: number; dateMs: number | null; seq: number }> = [];
  const cols: Array<{
    amount: number;
    dateMs: number | null;
    sortMs: number | null;
    seq: number;
  }> = [];
  let totalDue = 0;
  let totalCollection = 0;

  history.forEach((h, idx) => {
    const dueAmt = +(h.dueAmount || 0);
    const colAmt = +(h.dueCollection || 0);
    const parsedDue = parseDisplayDate(h.dueDate);
    const dueMs = parsedDue ? toUtcDayMs(parsedDue) : null;
    const parsedCol = parseDisplayDate(h.dueCollectionDate);
    const colMs = parsedCol ? toUtcDayMs(parsedCol) : null;

    if (dueAmt > 0) {
      totalDue += dueAmt;
      dues.push({ amount: dueAmt, dateMs: dueMs, seq: idx });
    }
    if (colAmt > 0) {
      totalCollection += colAmt;
      // If a legacy collection entry is missing dueCollectionDate, keep it paired with its
      // own row's dueDate (or before dated payments if that due is also undated) so it never
      // steals a newer dated collection during FIFO allocation.
      const fallbackSortMs = dueMs !== null ? dueMs : dueAmt > 0 ? Number.NEGATIVE_INFINITY : null;
      cols.push({ amount: colAmt, dateMs: colMs, sortMs: colMs ?? fallbackSortMs, seq: idx });
    }
  });

  if (totalDue <= 0 && totalCollection <= 0) return [];

  const sortDues = (
    a: { dateMs: number | null; seq: number },
    b: { dateMs: number | null; seq: number }
  ) => {
    if (a.dateMs !== null && b.dateMs !== null && a.dateMs !== b.dateMs) {
      return a.dateMs - b.dateMs;
    }
    if (a.dateMs !== null && b.dateMs === null) return -1;
    if (a.dateMs === null && b.dateMs !== null) return 1;
    return a.seq - b.seq;
  };

  const sortCols = (
    a: { sortMs: number | null; seq: number },
    b: { sortMs: number | null; seq: number }
  ) => {
    if (a.sortMs !== null && b.sortMs !== null && a.sortMs !== b.sortMs) {
      return a.sortMs - b.sortMs;
    }
    if (a.sortMs !== null && b.sortMs === null) return -1;
    if (a.sortMs === null && b.sortMs !== null) return 1;
    return a.seq - b.seq;
  };

  dues.sort(sortDues);
  cols.sort(sortCols);

  const EPS = 0.01;
  const netDue = Math.abs(totalDue - totalCollection) < EPS ? 0 : totalDue - totalCollection;
  const todayStart = toUtcDayMs(today);

  // Use the latest VALID dated due entry (never let an undated row wipe out all tags)
  const datedDues = dues.filter((d) => d.dateMs !== null);
  const lastDueEntry = datedDues.length > 0 ? datedDues[datedDues.length - 1] : null;
  const lastDueDateMs = lastDueEntry ? lastDueEntry.dateMs : null;
  if (lastDueDateMs === null) return [];

  const daysSinceLastDue = Math.max(0, Math.floor((todayStart - lastDueDateMs) / DAY_MS));

  // Any dues strictly before Last Due Date OR undated dues count as previous dues
  const prevDueTotal = dues
    .filter((d) => d.dateMs === null || d.dateMs < lastDueDateMs)
    .reduce((s, d) => s + d.amount, 0);
  const lastDueTotal = dues
    .filter((d) => d.dateMs !== null && d.dateMs === lastDueDateMs)
    .reduce((s, d) => s + d.amount, 0);

  // FIFO allocation of collections: previous dues first, then excess applied to the Last Due cycle
  let prevDueRemaining = prevDueTotal;
  const lastCyclePayments: Array<{ amount: number; daysFromLastDue: number }> = [];
  let latestLastCyclePayDay: number | null = null;
  let paidWithin20Days = 0;
  let vipThresholdDay: number | null = null;
  let installmentsWithin30Days = 0;
  let latestSlowPayDay = 0;

  cols.forEach((c) => {
    let rem = c.amount;
    if (prevDueRemaining > EPS) {
      const usedForPrev = Math.min(prevDueRemaining, rem);
      prevDueRemaining -= usedForPrev;
      rem -= usedForPrev;
    }
    if (rem > EPS && c.dateMs !== null) {
      const daysFromLastDue = Math.max(0, Math.round((c.dateMs - lastDueDateMs) / DAY_MS));
      lastCyclePayments.push({ amount: rem, daysFromLastDue });
      if (latestLastCyclePayDay === null || daysFromLastDue > latestLastCyclePayDay) {
        latestLastCyclePayDay = daysFromLastDue;
      }
      if (daysFromLastDue <= 20) {
        paidWithin20Days += rem;
        if (vipThresholdDay === null && paidWithin20Days >= 20000 - EPS) {
          vipThresholdDay = daysFromLastDue;
        }
      }
      if (c.dateMs >= lastDueDateMs && daysFromLastDue <= 30) {
        installmentsWithin30Days += 1;
        if (daysFromLastDue > latestSlowPayDay) {
          latestSlowPayDay = daysFromLastDue;
        }
      }
    }
  });

  // Oldest unpaid due age (FIFO) so old un-cleared dues (>45d) are properly caught as ঝুঁকিপূর্ণ
  const fifoStats = computeProprietorFifoDueStats(history, today);
  const oldestUnpaidDays = fifoStats.maxOpenDays;

  const prevDueCleared = prevDueTotal <= EPS || prevDueRemaining <= EPS;
  const lastDueCleared = prevDueCleared && netDue <= 0 && lastDueTotal > 0;

  const categories: ProprietorAutoCategory[] = [];

  // ২। নিয়মিত পরিশোধকারী: যাদের Due "0" এবং পূর্ববর্তী Due পরিশোধের পর Last Due Date থেকে ৮ দিনের মধ্যে পরিশোধকারী
  if (
    lastDueCleared &&
    totalCollection > 0 &&
    latestLastCyclePayDay !== null &&
    latestLastCyclePayDay <= 8
  ) {
    categories.push({
      label: 'নিয়মিত পরিশোধকারী',
      tone: 'good',
      days: latestLastCyclePayDay,
      basis: 'regular',
    });
  }

  // ৩। বিশ্বস্ত (VIP): পূর্ববর্তী Due পরিশোধের পর Last Due Date থেকে ২০ দিনের মধ্যে কমপক্ষে ২০,০০০/- বা ততোধিক টাকা পরিশোধকারী
  if (prevDueCleared && paidWithin20Days >= 20000 - EPS) {
    categories.push({
      label: 'বিশ্বস্ত (VIP)',
      tone: 'vip',
      days: vipThresholdDay ?? 0,
      basis: 'vip',
    });
  }

  // ৪। ধীর পরিশোধকারী: পূর্ববর্তী Due পরিশোধের পর Last Due Date থেকে ৩০ দিনের মধ্যে আংশিকভাবে একাধিকবারে পরিশোধকারী
  if (prevDueCleared && installmentsWithin30Days >= 2) {
    categories.push({
      label: 'ধীর পরিশোধকারী',
      tone: 'watch',
      days: latestSlowPayDay,
      basis: 'slow',
    });
  }

  // ৫। ঝুঁকিপূর্ণ: পূর্ববর্তী Due পরিশোধ না করে ৪৫ দিনের অধিক বকেয়া, অথবা Last Due Date থেকে ৪৫ দিনের বেশি অপরিশোধিত
  const isHighRisk =
    netDue > 0 &&
    (daysSinceLastDue > 45 ||
      (!prevDueCleared && oldestUnpaidDays !== null && oldestUnpaidDays > 45));

  // ১। Over Due: Last Due Date থেকে ৩০ দিনের অধিক কিন্তু ৪৫ দিনের মধ্যে বকেয়া (ঝুঁকিপূর্ণ না হলে)
  if (!isHighRisk && netDue > 0 && daysSinceLastDue > 30 && daysSinceLastDue <= 45) {
    categories.push({
      label: 'Over Due',
      tone: 'risk',
      days: daysSinceLastDue,
      basis: 'overdue',
    });
  }

  if (isHighRisk) {
    const riskDays =
      !prevDueCleared && oldestUnpaidDays !== null && oldestUnpaidDays > daysSinceLastDue
        ? oldestUnpaidDays
        : daysSinceLastDue;
    categories.push({
      label: 'ঝুঁকিপূর্ণ',
      tone: 'high-risk',
      days: riskDays,
      basis: 'risk',
    });
  }

  return categories;
}

export function getProprietorAutoCategory(
  p: Pick<Proprietor, 'dueHistory'>,
  today = new Date()
): ProprietorAutoCategory | null {
  return getProprietorAutoCategories(p, today)[0] ?? null;
}

export function getProprietorEffectiveTags(
  p: Proprietor,
  today = new Date()
): {
  autoCategory: ProprietorAutoCategory | null;
  autoCategories: ProprietorAutoCategory[];
  customTags: string[];
  allTags: string[];
} {
  const autoCategories = getProprietorAutoCategories(p, today);
  const autoCategory = autoCategories[0] ?? null;
  const customTags = normalizeProprietorCustomTags(p.tags);
  const allTags = [...autoCategories.map((c) => c.label), ...customTags];
  return { autoCategory, autoCategories, customTags, allTags };
}

export function getProprietorOverdueDays(p: Proprietor, today = new Date()): number | null {
  const s = getProprietorSummary(p);
  if (s.netDue <= 0) return null;
  const { maxOpenDays } = computeProprietorFifoDueStats(p.dueHistory, today);
  if (maxOpenDays !== null) return maxOpenDays;
  const lastD = parseDisplayDate(s.lastDueDate);
  if (!lastD) return null;
  return Math.max(0, Math.floor((toUtcDayMs(today) - toUtcDayMs(lastD)) / DAY_MS));
}

export function isProprietorOverdue30Plus(p: Proprietor, today = new Date()): boolean {
  const days = getProprietorOverdueDays(p, today);
  return days !== null && days >= 30;
}

export function getOverdueProprietorCount(proprietors: Proprietor[]): number {
  const today = new Date();
  return proprietors.filter((p) => isProprietorOverdue30Plus(p, today)).length;
}

export function buildProprietorReminderMessage(p: Proprietor, daysSince?: number | null): string {
  const s = getProprietorSummary(p);
  const name = (p.name || 'স্যার').trim();
  const shopPart = p.shop?.trim() ? ` (${p.shop.trim()})` : '';
  const amountText = fmtMoney(s.netDue);
  const daysPart =
    daysSince !== null && daysSince !== undefined && daysSince >= 30
      ? `, ${daysSince} দিন আগে`
      : '';
  const datePart = s.lastDueDate ? ` (সর্বশেষ বাকি: ${s.lastDueDate}${daysPart})` : '';
  return `আসসালামু আলাইকুম ${name}${shopPart}, রত্না ট্রেডার্স (Ratna Traders) থেকে বলছি। আপনার কাছে আমাদের মোট বকেয়া ${amountText}${datePart}। অনুগ্রহ করে দ্রুত বকেয়া টাকা পরিশোধ করার জন্য অনুরোধ রইল। ধন্যবাদ।`;
}

export function formatBDPhoneForWhatsApp(mobile?: string): string {
  if (!mobile) return '';
  const digits = mobile.replace(/\D/g, '');
  if (!digits) return '';
  if (/^8801[3-9]\d{8}$/.test(digits)) return digits;
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`;
  if (/^1[3-9]\d{8}$/.test(digits)) return `880${digits}`;
  return digits.length >= 8 ? digits : '';
}

export function formatBDPhoneForCall(mobile?: string): string {
  if (!mobile) return '';
  const trimmed = mobile.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (/^8801[3-9]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^01[3-9]\d{8}$/.test(digits)) return `+88${digits}`;
  if (/^1[3-9]\d{8}$/.test(digits)) return `+880${digits}`;
  if (digits.length >= 6) return trimmed.startsWith('+') ? `+${digits}` : digits;
  return '';
}

export function buildProprietorCallUrl(mobile?: string): string | null {
  const tel = formatBDPhoneForCall(mobile);
  return tel ? `tel:${tel}` : null;
}

export function buildWhatsAppUrlWithMessage(
  mobile: string | undefined,
  message: string
): string | null {
  const waNumber = formatBDPhoneForWhatsApp(mobile);
  if (!waNumber) return null;
  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

export function buildProprietorWhatsAppUrl(
  p: Proprietor,
  daysSince?: number | null
): string | null {
  const s = getProprietorSummary(p);
  const name = (p.name || 'স্যার').trim();
  const shopPart = p.shop?.trim() ? ` (${p.shop.trim()})` : '';
  const msg =
    s.netDue > 0
      ? buildProprietorReminderMessage(p, daysSince)
      : `আসসালামু আলাইকুম ${name}${shopPart}, রত্না ট্রেডার্স (Ratna Traders) থেকে বলছি।`;
  return buildWhatsAppUrlWithMessage(p.mobile, msg);
}

export interface ReceiptEventInput {
  date: string;
  type: 'due' | 'collection';
  dueAmount: number;
  collectionAmount: number;
  runningBalance: number;
}

export function buildProprietorReceiptText(
  p: Proprietor,
  event: ReceiptEventInput
): string {
  const name = (p.name || 'প্রোপ্রাইটর').trim();
  const shopPart = p.shop?.trim() ? ` (${p.shop.trim()})` : '';
  const prevBalance = event.runningBalance - event.dueAmount + event.collectionAmount;
  const txLine =
    event.type === 'collection'
      ? `পরিশোধ / জমা (−): ${fmtMoney(event.collectionAmount)}`
      : `নতুন বাকি (+): ${fmtMoney(event.dueAmount)}`;

  return [
    '*রত্না ট্রেডার্স (Ratna Traders)*',
    'Square Health & Hygiene — Distributor',
    '*লেনদেন রসিদ (Payment Receipt)*',
    `তারিখ: ${event.date || getTodayDisplayDate()}`,
    `প্রোপ্রাইটর: ${name}${shopPart}`,
    ...(p.mobile ? [`মোবাইল: ${p.mobile}`] : []),
    '------------------------',
    `পূর্বের বাকি: ${fmtMoney(prevBalance)}`,
    txLine,
    `*বর্তমান বাকি: ${fmtMoney(event.runningBalance)}*`,
    '------------------------',
    'ধন্যবাদান্তে, রত্না ট্রেডার্স।',
  ].join('\n');
}

export function buildProprietorMiniStatementText(
  p: Proprietor,
  events: ReceiptEventInput[],
  maxLines = 8
): string {
  const s = getProprietorSummary(p);
  const name = (p.name || 'প্রোপ্রাইটর').trim();
  const shopPart = p.shop?.trim() ? ` (${p.shop.trim()})` : '';
  const recent = events.slice(-maxLines);
  const txLines =
    recent.length === 0
      ? ['• কোনো লেনদেন রেকর্ড করা নেই']
      : recent.map((ev) => {
          const typeLbl = ev.type === 'collection' ? 'জমা −' : 'বাকি +';
          const amt = ev.type === 'collection' ? ev.collectionAmount : ev.dueAmount;
          return `• ${ev.date} | ${typeLbl}${fmtMoney(amt)} | জের: ${fmtMoney(ev.runningBalance)}`;
        });

  return [
    '*রত্না ট্রেডার্স (Ratna Traders)*',
    'Square Health & Hygiene — Distributor',
    '*মিনি স্টেটমেন্ট (Mini Statement)*',
    `প্রোপ্রাইটর: ${name}${shopPart}`,
    ...(p.mobile ? [`মোবাইল: ${p.mobile}`] : []),
    `তারিখ: ${getTodayDisplayDate()}`,
    '------------------------',
    `মোট বাকি: ${fmtMoney(s.totalDue)}`,
    `মোট পরিশোধ: ${fmtMoney(s.totalCollection)}`,
    `*বর্তমান নিট বাকি: ${fmtMoney(s.netDue)}*`,
    '------------------------',
    events.length > maxLines
      ? `সর্বশেষ ${maxLines}টি লেনদেন (মোট ${events.length}টি):`
      : 'লেনদেনের বিবরণ:',
    ...txLines,
    '------------------------',
    'ধন্যবাদান্তে, রত্না ট্রেডার্স।',
  ].join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below for file:// or restricted environments
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadJsonFile(filename: string, payload: unknown): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

export function isValidBDMobile(mobile: string): boolean {
  if (!mobile) return true;
  const cleaned = mobile.replace(/[\s\-()]/g, '');
  return /^(?:\+?880|0)1[3-9]\d{8}$/.test(cleaned);
}

export function getPageNumbers(current: number, total: number): Array<number | '...'> {
  const windowSize = 5;
  let start = Math.max(1, current - Math.floor(windowSize / 2));
  const end = Math.min(total, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);
  const pages: number[] = [];
  for (let i = start; i <= end; i++) pages.push(i);
  const result: Array<number | '...'> = [];
  if (start > 1) {
    result.push(1);
    if (start > 2) result.push('...');
  }
  result.push(...pages);
  if (end < total) {
    if (end < total - 1) result.push('...');
    result.push(total);
  }
  return result;
}

export function shouldUseMonthlyView(filteredRows: ComputedLedgerRow[]): boolean {
  if (filteredRows.length < 2) return false;
  const dates = filteredRows
    .map((r) => parseDisplayDate(r.date))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());
  if (dates.length < 2) return false;
  const spanDays = (dates[dates.length - 1].getTime() - dates[0].getTime()) / (1000 * 60 * 60 * 24);
  return spanDays > 45;
}

export interface MonthlyBucket {
  key: string;
  year: number;
  month: number;
  C: number;
  G: number;
  O: number;
  K: number;
  label: string;
}

export function groupByMonth(dataRows: ComputedLedgerRow[]): MonthlyBucket[] {
  const buckets = new Map<
    string,
    { key: string; year: number; month: number; C: number; G: number; O: number; K: number; lastDateObj: Date | null }
  >();
  dataRows.forEach((r) => {
    const d = parseDisplayDate(r.date);
    if (!d) return;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        year: d.getFullYear(),
        month: d.getMonth(),
        C: 0,
        G: 0,
        O: 0,
        K: 0,
        lastDateObj: null,
      });
    }
    const b = buckets.get(key)!;
    b.C += +(r.C || 0);
    b.G += r.G;
    if (!b.lastDateObj || d >= b.lastDateObj) {
      b.lastDateObj = d;
      b.O = r.O;
      b.K = r.K;
    }
  });
  return Array.from(buckets.values())
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .map((b) => ({
      key: b.key,
      year: b.year,
      month: b.month,
      C: b.C,
      G: b.G,
      O: b.O,
      K: b.K,
      label: `${MONTH_NAMES_SHORT[b.month]} '${String(b.year).slice(2)}`,
    }));
}

export function getPeriodRange(mode: PeriodMode) {
  const d = new Date();
  if (mode === 'day') {
    const curFrom = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const curTo = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
    const y = new Date(d);
    y.setDate(y.getDate() - 1);
    const prevFrom = new Date(y.getFullYear(), y.getMonth(), y.getDate());
    const prevTo = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 23, 59, 59);
    return { curFrom, curTo, prevFrom, prevTo, curLabel: 'Today', prevLabel: 'Yesterday' };
  }
  if (mode === '6month') {
    const curTo = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    const curFrom = new Date(d.getFullYear(), d.getMonth() - 5, 1);
    const prevTo = new Date(curFrom.getFullYear(), curFrom.getMonth(), 0, 23, 59, 59);
    const prevFrom = new Date(prevTo.getFullYear(), prevTo.getMonth() - 5, 1);
    const fmtM = (dt: Date) => `${MONTH_NAMES_SHORT[dt.getMonth()]} ${dt.getFullYear()}`;
    return {
      curFrom,
      curTo,
      prevFrom,
      prevTo,
      curLabel: `${fmtM(curFrom)} – ${fmtM(curTo)}`,
      prevLabel: `${fmtM(prevFrom)} – ${fmtM(prevTo)}`,
    };
  }
  if (mode === 'year') {
    const curFrom = new Date(d.getFullYear(), 0, 1);
    const curTo = new Date(d.getFullYear(), 11, 31, 23, 59, 59);
    const prevFrom = new Date(d.getFullYear() - 1, 0, 1);
    const prevTo = new Date(d.getFullYear() - 1, 11, 31, 23, 59, 59);
    return {
      curFrom,
      curTo,
      prevFrom,
      prevTo,
      curLabel: String(curFrom.getFullYear()),
      prevLabel: String(prevFrom.getFullYear()),
    };
  }
  const curFrom = new Date(d.getFullYear(), d.getMonth(), 1);
  const curTo = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
  const prevFrom = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  const prevTo = new Date(d.getFullYear(), d.getMonth(), 0, 23, 59, 59);
  return {
    curFrom,
    curTo,
    prevFrom,
    prevTo,
    curLabel: `${MONTH_NAMES_SHORT[curFrom.getMonth()]} ${curFrom.getFullYear()}`,
    prevLabel: `${MONTH_NAMES_SHORT[prevFrom.getMonth()]} ${prevFrom.getFullYear()}`,
  };
}

export function sumMetricsForRange(computed: ComputedLedgerRow[], from: Date, to: Date) {
  const rowsInRange = computed.filter((r) => {
    const dt = parseDisplayDate(r.date);
    if (!dt) return false;
    return dt >= from && dt <= to;
  });
  const delivered = rowsInRange.reduce((s, r) => s + (+(r.C || 0)), 0);
  const collection = rowsInRange.reduce((s, r) => s + r.G, 0);
  const expenses = rowsInRange.reduce((s, r) => s + (+(r.L || 0)) + (+(r.M || 0)) + (+(r.R || 0)), 0);
  const netCashChange = rowsInRange.reduce(
    (s, r) => s + (r.I - (+(r.L || 0)) - (+(r.M || 0)) - (+(r.R || 0))),
    0
  );
  return { delivered, collection, expenses, netCashChange, count: rowsInRange.length };
}

export function computeMonthlyReportData(
  computed: ComputedLedgerRow[],
  proprietors: Proprietor[],
  incentiveRows: IncentiveRow[],
  openingCash: number,
  monthFrom: Date,
  monthTo: Date,
  investorFunds: InvestorFundEntry[] = [],
  openingStock = 0,
  displaySlabRows: DisplaySlabRow[] = []
): MonthlyReportData {
  const inRange = (d: Date | null) => d !== null && d >= monthFrom && d <= monthTo;
  const beforeRange = (d: Date | null) => d !== null && d < monthFrom;

  const ledgerFiltered = computed.filter((r) => inRange(parseDisplayDate(r.date)));
  const priorRows = computed.filter((r) => beforeRange(parseDisplayDate(r.date)));
  const priorFunds = investorFunds
    .filter((f) => beforeRange(parseDisplayDate(f.date)))
    .reduce((s, f) => s + getSignedInvestorFundAmount(f), 0);
  const investorFundTotal = investorFunds
    .filter((f) => inRange(parseDisplayDate(f.date)))
    .reduce((s, f) => s + getSignedInvestorFundAmount(f), 0);

  const allDates = [
    ...computed.map((r) => parseDisplayDate(r.date)),
    ...investorFunds.map((f) => parseDisplayDate(f.date)),
  ]
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());
  const firstActivityDate = allDates.length ? allDates[0] : null;
  const endsBeforeStart = !!(firstActivityDate && monthTo < firstActivityDate);

  const priorLedgerNet = priorRows.reduce(
    (s, r) => s + r.I - (+(r.L || 0)) - (+(r.M || 0)) - (+(r.R || 0)),
    0
  );
  const cashOpening =
    priorRows.length === 0 && priorFunds === 0 && endsBeforeStart
      ? 0
      : openingCash + priorLedgerNet + priorFunds;
  const cashIn = ledgerFiltered.reduce((s, r) => s + r.I, 0);
  const cashOut = ledgerFiltered.reduce(
    (s, r) => s + (+(r.L || 0)) + (+(r.M || 0)) + (+(r.R || 0)),
    0
  );
  const cashClosing = cashOpening + cashIn + investorFundTotal - cashOut;

  const dueOpening = priorRows.slice(-1)[0]?.K || 0;
  const dueAdded = ledgerFiltered.reduce((s, r) => s + (+(r.J || 0)), 0);
  const dueCollectedLedger = ledgerFiltered.reduce((s, r) => s + (+(r.F || 0)), 0);
  const dueClosing = dueOpening - dueCollectedLedger + dueAdded;

  const deliveryCostTotal = ledgerFiltered.reduce((s, r) => s + (+(r.H || 0)), 0);
  const otherExpenseTotal = ledgerFiltered.reduce((s, r) => s + (+(r.M || 0)), 0);
  const expenseTotal = deliveryCostTotal + otherExpenseTotal;
  const assetTotal = ledgerFiltered.reduce((s, r) => s + (+(r.R || 0)), 0);
  const commissionTotal = ledgerFiltered.reduce((s, r) => s + (+(r.N || 0)), 0);
  const incentiveFiltered = incentiveRows.filter((r) => inRange(parseDisplayDate(r.date)));
  const incentiveTotal = incentiveFiltered.reduce(
    (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
    0
  );

  const allTx: DueTransaction[] = [];
  proprietors.forEach((p) => (p.dueHistory || []).forEach((h) => allTx.push(h)));
  const propOpenGiven = allTx
    .filter((h) => (h.dueDate ? beforeRange(parseDisplayDate(h.dueDate)) : true))
    .reduce((s, h) => s + (+(h.dueAmount || 0)), 0);
  const propOpenCollected = allTx
    .filter((h) => (h.dueCollectionDate ? beforeRange(parseDisplayDate(h.dueCollectionDate)) : true))
    .reduce((s, h) => s + (+(h.dueCollection || 0)), 0);
  const propOpening = propOpenGiven - propOpenCollected;
  const propGiven = allTx
    .filter((h) => h.dueDate && inRange(parseDisplayDate(h.dueDate)))
    .reduce((s, h) => s + (+(h.dueAmount || 0)), 0);
  const propCollected = allTx
    .filter((h) => h.dueCollectionDate && inRange(parseDisplayDate(h.dueCollectionDate)))
    .reduce((s, h) => s + (+(h.dueCollection || 0)), 0);
  const propClosing = propOpening + propGiven - propCollected;

  const incomeTotal = commissionTotal + incentiveTotal;
  const profitLoss = incomeTotal - expenseTotal;

  const displaySlabFiltered = displaySlabRows.filter((r) => inRange(parseDisplayDate(r.date)));
  const displaySlabTotal = displaySlabFiltered.reduce((s, r) => s + (+(r.adjustment || 0)), 0);

  const priorCommission = priorRows.reduce((s, r) => s + (+(r.N || 0)), 0);
  const priorIncentive = incentiveRows
    .filter((r) => beforeRange(parseDisplayDate(r.date)))
    .reduce(
      (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
      0
    );
  const priorDisplaySlab = displaySlabRows
    .filter((r) => beforeRange(parseDisplayDate(r.date)))
    .reduce((s, r) => s + (+(r.adjustment || 0)), 0);
  const squareOpening =
    priorRows.reduce((s, r) => s + (+(r.productReceived || 0)) - (+(r.L || 0)), 0) -
    priorCommission -
    priorIncentive -
    priorDisplaySlab;
  const squareReceived = ledgerFiltered.reduce((s, r) => s + (+(r.productReceived || 0)), 0);
  const squareSent = ledgerFiltered.reduce((s, r) => s + (+(r.L || 0)), 0);
  const squareClosing =
    squareOpening +
    squareReceived -
    squareSent -
    commissionTotal -
    incentiveTotal -
    displaySlabTotal;

  const assetCumulative = computed
    .filter((r) => {
      const dt = parseDisplayDate(r.date);
      return dt && dt <= monthTo;
    })
    .reduce((s, r) => s + (+(r.R || 0)), 0);

  const rowsUpToMonth = computed.filter((r) => {
    const dt = parseDisplayDate(r.date);
    return dt && dt <= monthTo;
  });
  const hasStockTracked =
    openingStock !== 0 ||
    rowsUpToMonth.some(
      (r) => (+(r.productStock || 0)) > 0 || (+(r.productReceived || 0)) > 0 || (+(r.Q || 0)) !== 0
    );
  const productStockClosing = hasStockTracked
    ? rowsUpToMonth.length > 0
      ? rowsUpToMonth[rowsUpToMonth.length - 1].currentProductStock
      : openingStock
    : 0;

  return {
    cashOpening,
    cashIn,
    investorFundTotal,
    cashOut,
    cashClosing,
    dueOpening,
    dueAdded,
    dueCollectedLedger,
    dueClosing,
    deliveryCostTotal,
    otherExpenseTotal,
    expenseTotal,
    assetTotal,
    assetCumulative,
    productStockClosing,
    commissionTotal,
    incentiveTotal,
    incomeTotal,
    profitLoss,
    propOpening,
    propGiven,
    propCollected,
    propClosing,
    squareOpening,
    squareClosing,
    entryCount: ledgerFiltered.length,
  };
}

export function computeBusinessInsights(
  computed: ComputedLedgerRow[],
  proprietors: Proprietor[],
  incentiveRows: IncentiveRow[],
  displaySlabRows: DisplaySlabRow[] = []
): InsightItem[] {
  if (computed.length === 0) return [];
  const today = new Date();
  const { curFrom, curTo, prevFrom, prevTo } = getPeriodRange('month');

  const curRows = computed.filter((r) => {
    const d = parseDisplayDate(r.date);
    return d && d >= curFrom && d <= curTo;
  });
  const prevRows = computed.filter((r) => {
    const d = parseDisplayDate(r.date);
    return d && d >= prevFrom && d <= prevTo;
  });

  const metrics = (rowsArr: ComputedLedgerRow[]) => {
    const commission = rowsArr.reduce((s, r) => s + (+(r.N || 0)), 0);
    const expense = rowsArr.reduce((s, r) => s + (+(r.H || 0)) + (+(r.M || 0)) + (+(r.R || 0)), 0);
    const dueAdded = rowsArr.reduce((s, r) => s + (+(r.J || 0)), 0);
    const dueCollected = rowsArr.reduce((s, r) => s + (+(r.F || 0)), 0);
    const lastRow = rowsArr[rowsArr.length - 1];
    return {
      commission,
      expense,
      dueAdded,
      dueCollected,
      closingCash: lastRow ? lastRow.O : null,
      closingDue: lastRow ? lastRow.K : null,
    };
  };

  const cur = metrics(curRows);
  const prev = metrics(prevRows);

  const curIncentive = incentiveRows
    .filter((r) => {
      const d = parseDisplayDate(r.date);
      return d && d >= curFrom && d <= curTo;
    })
    .reduce((s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)), 0);

  const prevIncentive = incentiveRows
    .filter((r) => {
      const d = parseDisplayDate(r.date);
      return d && d >= prevFrom && d <= prevTo;
    })
    .reduce((s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)), 0);

  const curIncome = cur.commission + curIncentive;
  const prevIncome = prev.commission + prevIncentive;
  const curPL = curIncome - cur.expense;
  const prevPL = prevIncome - prev.expense;

  const findings: InsightItem[] = [];

  if (curPL < 0) {
    findings.push({
      level: 'risk',
      title: 'This month is running at a loss',
      detail: `Net result so far this month: ${fmtMoney(curPL)}`,
      suggestion: 'Review Other Expenses and Delivery Cost — see if any can be trimmed, and push for faster due collection.',
    });
  } else if (prevRows.length > 0 && curPL < prevPL) {
    findings.push({
      level: 'watch',
      title: 'Profit has decreased compared to last month',
      detail: `This month: ${fmtMoney(curPL)}, last month: ${fmtMoney(prevPL)}`,
      suggestion: 'Check whether delivery volume dropped, expenses rose, or an incentive claim was missed.',
    });
  } else if (prevRows.length > 0 && curPL > prevPL) {
    findings.push({
      level: 'good',
      title: 'Profit has improved compared to last month',
      detail: `This month: ${fmtMoney(curPL)}, last month: ${fmtMoney(prevPL)}`,
      suggestion: 'Whatever changed this month is working — keep it up.',
    });
  }

  if (curIncome > 0) {
    const ratio = cur.expense / curIncome;
    if (ratio > 0.5) {
      findings.push({
        level: 'risk',
        title: 'Expenses are eating a large share of income',
        detail: `Expenses are ${(ratio * 100).toFixed(0)}% of this month's income (${fmtMoney(cur.expense)} of ${fmtMoney(curIncome)})`,
        suggestion: 'Review Other Expenses and Delivery Cost line items for anything avoidable.',
      });
    }
  }

  if (cur.closingCash !== null && prev.closingCash !== null && cur.closingCash < prev.closingCash) {
    findings.push({
      level: 'watch',
      title: 'Cash in hand has decreased',
      detail: `This month: ${fmtMoney(cur.closingCash)}, last month: ${fmtMoney(prev.closingCash)}`,
      suggestion: 'Watch liquidity closely — speed up due collection if this continues.',
    });
  }

  if (cur.closingDue !== null && prev.closingDue !== null && cur.closingDue > prev.closingDue) {
    findings.push({
      level: 'watch',
      title: 'Market due has increased',
      detail: `This month: ${fmtMoney(cur.closingDue)}, up from ${fmtMoney(prev.closingDue)}`,
      suggestion: 'New due is outpacing collection — prioritize follow-ups on outstanding market accounts.',
    });
  }

  const squarePayableAsOf = (cutoff: Date) =>
    computed
      .filter((r) => {
        const d = parseDisplayDate(r.date);
        return d && d <= cutoff;
      })
      .reduce(
        (s, r) => s + (+(r.productReceived || 0)) - (+(r.L || 0)) - (+(r.N || 0)),
        0
      ) -
    incentiveRows
      .filter((r) => {
        const d = parseDisplayDate(r.date);
        return d && d <= cutoff;
      })
      .reduce(
        (s, r) => s + (+(r.inMarket || 0)) + (+(r.collection || 0)) + (+(r.bonus || 0)),
        0
      ) -
    displaySlabRows
      .filter((r) => {
        const d = parseDisplayDate(r.date);
        return d && d <= cutoff;
      })
      .reduce((s, r) => s + (+(r.adjustment || 0)), 0);

  const squareCur = squarePayableAsOf(curTo);
  const squarePrev = squarePayableAsOf(prevTo);
  if (squareCur > squarePrev) {
    findings.push({
      level: 'watch',
      title: 'Amount payable to Square has increased',
      detail: `Payable now: ${fmtMoney(squareCur)}, was ${fmtMoney(squarePrev)} at the end of last month`,
      suggestion: 'Consider settling Square payments more promptly to avoid the balance growing further.',
    });
  }

  const openingDue =
    computed
      .filter((r) => {
        const d = parseDisplayDate(r.date);
        return d && d < curFrom;
      })
      .slice(-1)[0]?.K || 0;
  const totalAvailable = openingDue + cur.dueAdded;
  if (totalAvailable > 0) {
    const collectionRate = (cur.dueCollected / totalAvailable) * 100;
    if (collectionRate < 50) {
      findings.push({
        level: 'watch',
        title: 'Due collection rate is low this month',
        detail: `Only ${collectionRate.toFixed(0)}% of available due (opening + new) was collected this month`,
        suggestion: 'More frequent visits or reminders to clients with outstanding balances could help.',
      });
    }
  }

  const overdue = proprietors
    .map((p) => {
      const s = getProprietorSummary(p);
      if (s.netDue <= 0) return null;
      const lastD = parseDisplayDate(s.lastDueDate);
      const daysSince = lastD
        ? Math.floor((today.getTime() - lastD.getTime()) / (1000 * 60 * 60 * 24))
        : null;
      return { name: p.name, netDue: s.netDue, daysSince };
    })
    .filter((x): x is { name: string; netDue: number; daysSince: number } =>
      x !== null && x.daysSince !== null && x.daysSince >= 30
    )
    .sort((a, b) => b.netDue - a.netDue)
    .slice(0, 5);

  if (overdue.length > 0) {
    findings.push({
      level: 'risk',
      title: `${overdue.length} proprietor(s) overdue 30+ days`,
      detail: overdue.map((x) => `${x.name}: ${fmtMoney(x.netDue)} (${x.daysSince} days)`).join('; '),
      suggestion: 'Prioritize these for collection — older balances get harder to recover.',
    });
  } else if (proprietors.length > 0) {
    findings.push({
      level: 'good',
      title: 'No long-overdue proprietor balances',
      detail: 'All outstanding dues are either settled or under 30 days old.',
      suggestion: '',
    });
  }

  const lastMonthKey = `${prevFrom.getFullYear()}-${String(prevFrom.getMonth() + 1).padStart(2, '0')}`;
  const hasLastMonthIncentive = incentiveRows.some((r) => r.month === lastMonthKey);
  if (!hasLastMonthIncentive) {
    findings.push({
      level: 'watch',
      title: 'No incentive entry found for last month',
      detail: `No Monthly Incentive record exists for ${MONTH_NAMES_FULL[prevFrom.getMonth()]} ${prevFrom.getFullYear()}`,
      suggestion: 'Confirm with Square whether an incentive was due for that month and log it if so.',
    });
  }

  const order = { risk: 0, watch: 1, good: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  return findings;
}

export function openNativeDatePicker(input: HTMLInputElement | null) {
  if (!input) return;
  try {
    if (typeof input.showPicker === 'function') {
      input.showPicker();
      return;
    }
  } catch {
    // fallback
  }
  input.focus();
}

export interface FiscalYearInfo {
  startYear: number;
  endYear: number;
  key: string;
  shortLabel: string;
  label: string;
  from: Date;
  to: Date;
  monthKeys: string[];
}

export function getFiscalYearStartYear(year: number, month1to12: number): number {
  return month1to12 >= 7 ? year : year - 1;
}

export function getFiscalYearInfo(fyStartYear: number): FiscalYearInfo {
  const endYear = fyStartYear + 1;
  const monthKeys: string[] = [];
  for (let mo = 7; mo <= 12; mo += 1) {
    monthKeys.push(`${fyStartYear}-${String(mo).padStart(2, '0')}`);
  }
  for (let mo = 1; mo <= 6; mo += 1) {
    monthKeys.push(`${endYear}-${String(mo).padStart(2, '0')}`);
  }
  return {
    startYear: fyStartYear,
    endYear,
    key: `${fyStartYear}-${endYear}`,
    shortLabel: `July ${fyStartYear} - June ${endYear}`,
    label: `July ${fyStartYear} - June ${endYear}`,
    from: new Date(fyStartYear, 6, 1, 0, 0, 0),
    to: new Date(endYear, 5, 30, 23, 59, 59),
    monthKeys,
  };
}

export function sumFiscalYearStatementInputs(
  store: FinancialStatementStore,
  fyStartYear: number,
  maxMonthKey?: string
): {
  miscIncome: number;
  officeGodownFare: number;
  productReceivedCost: number;
  deliveryVanRepairCost: number;
  electricityBill: number;
  internetBill: number;
  conveyance: number;
  miscExpenses: number;
  salary: number;
} {
  const { monthKeys } = getFiscalYearInfo(fyStartYear);
  const eligibleKeys = maxMonthKey ? monthKeys.filter((mk) => mk <= maxMonthKey) : monthKeys;
  const sumField = (field: keyof MonthlyStatementInputs) =>
    eligibleKeys.reduce((acc, mk) => acc + (+(store.byMonth[mk]?.[field] || 0)), 0);

  return {
    miscIncome: sumField('miscIncome'),
    officeGodownFare: sumField('officeGodownFare'),
    productReceivedCost: sumField('productReceivedCost'),
    deliveryVanRepairCost: sumField('deliveryVanRepairCost'),
    electricityBill: sumField('electricityBill'),
    internetBill: sumField('internetBill'),
    conveyance: sumField('conveyance'),
    miscExpenses: sumField('miscExpenses'),
    salary: sumField('salary'),
  };
}

export function getMonthKeysInRange(fromMonthKey: string, toMonthKey: string): string[] {
  const valid = /^\d{4}-\d{2}$/;
  if (!valid.test(fromMonthKey) || !valid.test(toMonthKey)) return [];
  const startKey = fromMonthKey <= toMonthKey ? fromMonthKey : toMonthKey;
  const endKey = fromMonthKey <= toMonthKey ? toMonthKey : fromMonthKey;
  let [y, m] = startKey.split('-').map(Number);
  const [endY, endM] = endKey.split('-').map(Number);
  const keys: string[] = [];
  let guard = 0;
  while ((y < endY || (y === endY && m <= endM)) && guard < 240) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return keys;
}

export function sumMonthRangeStatementInputs(
  store: FinancialStatementStore,
  fromMonthKey: string,
  toMonthKey: string
): {
  miscIncome: number;
  officeGodownFare: number;
  productReceivedCost: number;
  deliveryVanRepairCost: number;
  electricityBill: number;
  internetBill: number;
  conveyance: number;
  miscExpenses: number;
  salary: number;
} {
  const eligibleKeys = getMonthKeysInRange(fromMonthKey, toMonthKey);
  const sumField = (field: keyof MonthlyStatementInputs) =>
    eligibleKeys.reduce((acc, mk) => acc + (+(store.byMonth[mk]?.[field] || 0)), 0);

  return {
    miscIncome: sumField('miscIncome'),
    officeGodownFare: sumField('officeGodownFare'),
    productReceivedCost: sumField('productReceivedCost'),
    deliveryVanRepairCost: sumField('deliveryVanRepairCost'),
    electricityBill: sumField('electricityBill'),
    internetBill: sumField('internetBill'),
    conveyance: sumField('conveyance'),
    miscExpenses: sumField('miscExpenses'),
    salary: sumField('salary'),
  };
}
