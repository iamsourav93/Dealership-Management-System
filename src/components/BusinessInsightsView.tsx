import React, { useState } from 'react';
import {
  ComputedLedgerRow,
  DisplaySlabRow,
  IncentiveRow,
  InsightItem,
  Proprietor,
} from '../types/ledger';
import { computeBusinessInsights } from '../utils/ledger';

interface BusinessInsightsViewProps {
  todayDisplayLabel: string;
  computed: ComputedLedgerRow[];
  proprietors: Proprietor[];
  incentiveRows: IncentiveRow[];
  displaySlabRows: DisplaySlabRow[];
  lastGenerated: string | null;
  onMarkGenerated: (isoString: string) => void;
  onToast: (msg: string, type?: '' | 'success' | 'error') => void;
}

export const BusinessInsightsView: React.FC<BusinessInsightsViewProps> = ({
  todayDisplayLabel,
  computed,
  proprietors,
  incentiveRows,
  displaySlabRows,
  lastGenerated,
  onMarkGenerated,
  onToast,
}) => {
  const [generatedOnce, setGeneratedOnce] = useState(false);
  const [insights, setInsights] = useState<InsightItem[]>([]);

  const handleGenerate = () => {
    const items = computeBusinessInsights(computed, proprietors, incentiveRows, displaySlabRows);
    setInsights(items);
    setGeneratedOnce(true);
    if (computed.length > 0) {
      onMarkGenerated(new Date().toISOString());
    }
  };

  const handlePrint = () => {
    if (!generatedOnce || insights.length === 0) {
      onToast(
        'Please click "Generate This Week\'s Insights" first, then Download / Print.',
        'error'
      );
      return;
    }
    setTimeout(() => window.print(), 100);
  };

  let lastGenLabel = "You haven't generated insights yet.";
  if (lastGenerated) {
    const lastDate = new Date(lastGenerated);
    const daysAgo = Math.floor((new Date().getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    const dateStr = lastDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    if (daysAgo >= 7) {
      lastGenLabel = `Last generated ${dateStr} (${daysAgo} days ago) — it's time for a fresh look.`;
    } else if (daysAgo === 0) {
      lastGenLabel = `Last generated today (${dateStr}).`;
    } else {
      lastGenLabel = `Last generated ${dateStr} (${daysAgo} day${daysAgo === 1 ? '' : 's'} ago).`;
    }
  }

  return (
    <div id="view-insights" className="view">
      <div className="topbar">
        <div>
          <div className="topbar-title">Business Insights</div>
          <div className="topbar-date">{todayDisplayLabel}</div>
        </div>
        <div className="topbar-actions">
          <button className="btn btn-outline" onClick={handlePrint}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download / Print
          </button>
        </div>
      </div>

      <div className="insights-intro">
        <div className="insights-intro-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" />
            <path d="M8.5 8.5v.01M16 15.5v.01M12 12v.01M11 17v.01M7 14v.01" />
          </svg>
        </div>
        <div className="insights-intro-title">এই সপ্তাহের ব্যবসা বিশ্লেষণ</div>
        <div className="insights-intro-sub">
          আপনার Daily Entry, Due Proprietors, ও Monthly Incentive-এর সব ডেটা বিশ্লেষণ করে কোথায় উন্নতি করা যায়, কোথায় সতর্ক থাকা দরকার তা দেখানো হবে। সপ্তাহে অন্তত একবার নতুন করে দেখে নিন — যেকোনো সময় নতুন ডেটা দিয়ে আবার Generate করলেই সর্বশেষ হিসাব পাবেন।
        </div>
        <button className="btn btn-primary" onClick={handleGenerate}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2" />
          </svg>
          Generate This Week&apos;s Insights
        </button>
        <div className="insights-last-gen">{lastGenLabel}</div>
      </div>

      {generatedOnce && (
        <div className="insights-report">
          {computed.length === 0 ? (
            <div className="insights-empty">
              এখনও কোনো Daily Entry নেই — কিছু ডেটা যোগ করার পর এখানে বিশ্লেষণ দেখা যাবে।
            </div>
          ) : insights.length === 0 ? (
            <div className="insights-empty">
              এখনো একটা পূর্ণাঙ্গ মাসের তুলনা করার মতো যথেষ্ট ডেটা জমা হয়নি — আরও কিছুদিন এন্ট্রি দেওয়ার পর আবার Generate করুন।
            </div>
          ) : (
            insights.map((f, idx) => (
              <div key={idx} className={`insight-card ${f.level}`}>
                <div className="insight-card-head">
                  <span className={`insight-badge ${f.level}`}>
                    {f.level === 'risk'
                      ? 'Needs Attention'
                      : f.level === 'watch'
                        ? 'Watch This'
                        : 'Going Well'}
                  </span>
                  <span className="insight-title">{f.title}</span>
                </div>
                <div className="insight-detail">{f.detail}</div>
                {f.suggestion && <div className="insight-suggestion">💡 {f.suggestion}</div>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
