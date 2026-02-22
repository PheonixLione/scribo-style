import { useState, useEffect } from 'react';
import { getAnalytics, type AnalyticsData } from '../lib/analytics';
import { BarChart3, Download, Eye, Sparkles, Star } from 'lucide-react';

export default function Admin() {
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    setData(getAnalytics());
  }, []);

  if (!data) return null;

  const totalPayResponses = data.payYes + data.payMaybe + data.payNo;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <BarChart3 className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold text-foreground">NoteScribe — Admin Dashboard</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        {/* Usage Stats */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Usage Analytics
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard icon={<Eye className="h-5 w-5" />} label="Total Visits" value={data.totalVisits} />
            <StatCard icon={<Sparkles className="h-5 w-5" />} label="Total Generates" value={data.totalGenerates} sub={`Rate: ${(data.generateRate * 100).toFixed(1)}%`} />
            <StatCard icon={<Download className="h-5 w-5" />} label="Total Downloads" value={data.totalDownloads} sub={`Rate: ${(data.downloadRate * 100).toFixed(1)}%`} />
          </div>
        </section>

        {/* Payment Intent */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Payment Intent Responses
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <StatCard label="Yes" value={data.payYes} sub={totalPayResponses > 0 ? `${(data.payYesPct * 100).toFixed(1)}% of responses` : ''} />
            <StatCard label="Maybe" value={data.payMaybe} />
            <StatCard label="No" value={data.payNo} />
            <StatCard label="Total Responses" value={totalPayResponses} />
          </div>
        </section>

        {/* Feedback */}
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Feedback Entries ({data.feedbackEntries.length})
          </h2>
          {data.feedbackEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No feedback yet.</p>
          ) : (
            <div className="space-y-3">
              {data.feedbackEntries.map((fb, i) => (
                <div key={i} className="rounded-xl border border-border bg-card p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star key={s} className={`h-4 w-4 ${s <= fb.rating ? 'text-primary fill-primary' : 'text-muted-foreground/30'}`} />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(fb.timestamp).toLocaleDateString()}
                    </span>
                    {fb.useAgain !== null && (
                      <span className={`text-xs px-2 py-0.5 rounded-full ${fb.useAgain ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {fb.useAgain ? 'Would use again' : 'Would not use again'}
                      </span>
                    )}
                  </div>
                  {fb.liked && <p className="text-sm text-foreground"><strong>Liked:</strong> {fb.liked}</p>}
                  {fb.issues && <p className="text-sm text-foreground"><strong>Issues:</strong> {fb.issues}</p>}
                  {fb.email && <p className="text-xs text-muted-foreground">Email: {fb.email}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon?: React.ReactNode; label: string; value: number; sub?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-muted-foreground mb-1">
        {icon}
        <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}
