// ── Client-side analytics (localStorage) ─────────────────────────────────────

const KEYS = {
  visits: 'ns_totalVisits',
  generates: 'ns_totalGenerates',
  downloads: 'ns_totalDownloads',
  payYes: 'ns_payYesCount',
  payMaybe: 'ns_payMaybeCount',
  payNo: 'ns_payNoCount',
  feedbackEntries: 'ns_feedbackEntries',
  sessionCounted: 'ns_sessionCounted',
  popupShown: 'ns_popupShownThisSession',
} as const;

function getNum(key: string): number {
  return parseInt(localStorage.getItem(key) || '0', 10) || 0;
}

function incr(key: string) {
  localStorage.setItem(key, String(getNum(key) + 1));
}

// Called once per page load / session
export function trackVisit() {
  if (sessionStorage.getItem(KEYS.sessionCounted)) return;
  sessionStorage.setItem(KEYS.sessionCounted, '1');
  incr(KEYS.visits);
}

export function trackGenerate() { incr(KEYS.generates); }
export function trackDownload() { incr(KEYS.downloads); }

export function trackPayResponse(response: 'yes' | 'maybe' | 'no') {
  if (response === 'yes') incr(KEYS.payYes);
  else if (response === 'maybe') incr(KEYS.payMaybe);
  else incr(KEYS.payNo);
}

export function wasPopupShownThisSession(): boolean {
  return !!sessionStorage.getItem(KEYS.popupShown);
}

export function markPopupShown() {
  sessionStorage.setItem(KEYS.popupShown, '1');
}

export interface FeedbackEntry {
  rating: number;
  liked: string;
  issues: string;
  useAgain: boolean | null;
  email: string;
  timestamp: number;
}

export function saveFeedback(entry: FeedbackEntry) {
  const existing = getFeedbackEntries();
  existing.push(entry);
  localStorage.setItem(KEYS.feedbackEntries, JSON.stringify(existing));
}

export function getFeedbackEntries(): FeedbackEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEYS.feedbackEntries) || '[]');
  } catch { return []; }
}

export interface AnalyticsData {
  totalVisits: number;
  totalGenerates: number;
  totalDownloads: number;
  generateRate: number;
  downloadRate: number;
  payYes: number;
  payMaybe: number;
  payNo: number;
  payYesPct: number;
  feedbackEntries: FeedbackEntry[];
}

export function getAnalytics(): AnalyticsData {
  const totalVisits = getNum(KEYS.visits);
  const totalGenerates = getNum(KEYS.generates);
  const totalDownloads = getNum(KEYS.downloads);
  const payYes = getNum(KEYS.payYes);
  const payMaybe = getNum(KEYS.payMaybe);
  const payNo = getNum(KEYS.payNo);
  const totalPay = payYes + payMaybe + payNo;

  return {
    totalVisits,
    totalGenerates,
    totalDownloads,
    generateRate: totalVisits > 0 ? totalGenerates / totalVisits : 0,
    downloadRate: totalVisits > 0 ? totalDownloads / totalVisits : 0,
    payYes,
    payMaybe,
    payNo,
    payYesPct: totalPay > 0 ? payYes / totalPay : 0,
    feedbackEntries: getFeedbackEntries(),
  };
}
