export type AppMode = 'owner' | 'viewer';

export type ViewName =
  | 'dashboard'
  | 'entry'
  | 'report'
  | 'proprietors'
  | 'proprietor-detail'
  | 'incentive'
  | 'display-slab'
  | 'accounts'
  | 'monthlyreport'
  | 'insights'
  | 'trash';

export type PeriodMode = 'day' | 'month' | '6month' | 'year';

export type PresetMode = 'all' | 'this-month' | 'last-month' | 'custom';

export interface LedgerRow {
  date: string; // dd/mm/yyyy
  C: number;    // Product delivered
  Q?: number;   // Product Adjustment
  F: number;    // Due collection
  H: number;    // Delivery cost
  J: number;    // Today's due
  L: number;    // Sent to Square
  M: number;    // Other expenses
  R?: number;   // Asset
  productStock?: number;    // Legacy opening stock (kept optional for backward compatibility)
  productReceived?: number; // Product Received
  N?: number;
  P: string;    // Remarks
}

export interface CalculatedFields {
  D: number; // Collection target (Previous Closing Due + Product Delivered)
  E: number; // Delivered collection
  G: number; // Total collection (Day's Collection)
  I: number; // Market cash (Net Market Cash)
  K: number; // Due to date (Closing Due)
  N: number; // Commission Received (4.4% of C)
  O: number; // Cash in hand (Closing Cash)
  currentProductStock: number; // Opening/Previous Stock - Product Delivered + Product Received - Product Adjustment
}

export type ComputedLedgerRow = LedgerRow & CalculatedFields;

export interface DueTransaction {
  dueAmount: number;
  dueDate: string;
  dueCollection: number;
  dueCollectionDate: string;
}

export type ProprietorTagTone = 'good' | 'risk' | 'high-risk' | 'watch' | 'vip' | 'neutral';

export interface ProprietorTagPreset {
  label: string;
  tone: ProprietorTagTone;
}

export interface ProprietorAutoCategory {
  label: string;
  tone: ProprietorTagTone;
  days: number;
  basis: 'overdue' | 'regular' | 'vip' | 'slow' | 'risk' | 'open' | 'settled' | 'new-shop';
}

export interface Proprietor {
  name: string;
  shop: string;
  address: string;
  mobile: string;
  tags?: string[];
  dueHistory: DueTransaction[];
}

export interface ProprietorSummary {
  totalDue: number;
  totalCollection: number;
  netDue: number;
  lastDueDate: string;
  lastCollectionDate: string;
}

export interface IncentiveRow {
  date: string;       // dd/mm/yyyy
  month: string;      // yyyy-mm
  inMarket: number;
  collection: number;
  bonus: number;
}

export interface DisplaySlabRow {
  id: string;
  date: string;       // dd/mm/yyyy
  month?: string;     // yyyy-mm (Month of Adjustment)
  adjustment: number; // BDT amount
}

export interface InvestorFundEntry {
  id: string;
  date: string;       // dd/mm/yyyy
  amount: number;
  note?: string;
  type?: 'received' | 'given';
}

export interface MonthlyTarget {
  collectionTarget: number;
  deliveryTarget: number;
}

export interface InsightItem {
  level: 'risk' | 'watch' | 'good';
  title: string;
  detail: string;
  suggestion: string;
}

export interface MonthlyReportData {
  cashOpening: number;
  cashIn: number;
  investorFundTotal: number;
  cashOut: number;
  cashClosing: number;
  dueOpening: number;
  dueAdded: number;
  dueCollectedLedger: number;
  dueClosing: number;
  deliveryCostTotal: number;
  otherExpenseTotal: number;
  expenseTotal: number;
  assetTotal: number;
  assetCumulative: number;
  productStockClosing: number;
  commissionTotal: number;
  incentiveTotal: number;
  incomeTotal: number;
  profitLoss: number;
  propOpening: number;
  propGiven: number;
  propCollected: number;
  propClosing: number;
  squareOpening: number;
  squareClosing: number;
  entryCount: number;
}

export interface ToastItem {
  id: number;
  msg: string;
  type: '' | 'success' | 'error';
}

export type TrashItemType = 'ledger' | 'proprietor' | 'incentive' | 'display_slab' | 'investor_fund';

export interface TrashItem {
  id: string;
  type: TrashItemType;
  deletedAt: string;
  expiresAt: string;
  label: string;
  summary: string;
  payload: LedgerRow | Proprietor | IncentiveRow | DisplaySlabRow | InvestorFundEntry;
}

export interface CashCheckEntry {
  id: string;
  date: string; // dd/mm/yyyy
  checkedAt: string; // ISO string
  expectedCash: number;
  countedCash: number;
  difference: number; // countedCash - expectedCash
  denominations?: Record<string, number>;
  note?: string;
}

export interface DueReconciliationSummary {
  ledgerDueClosing: number;
  proprietorsDueTotal: number;
  difference: number; // ledgerDueClosing - proprietorsDueTotal
  isMatched: boolean;
}

export interface MonthlyStatementInputs {
  cashAtBank: string;
  deliveryVanExtra: string;
  miscIncome: string;
  officeGodownFare: string;
  productReceivedCost: string;
  deliveryVanRepairCost: string;
  electricityBill: string;
  internetBill: string;
  conveyance: string;
  miscExpenses: string;
  salary: string;
}

export interface FinancialStatementStore {
  byMonth: Record<string, Partial<MonthlyStatementInputs>>;
  cashAtBank?: string;
  deliveryVanExtra?: string;
  businessName?: string;
}
