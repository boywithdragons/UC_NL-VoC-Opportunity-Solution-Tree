import React from 'react';
type Props = { filters: any; setFilters: (updater: any) => void; total: number; shown: number; onReset: () => void; };
const LOOKBACKS = [{ id: '7d', label: 'Last 7 Days' }, { id: '14d', label: 'Last 14 Days' }, { id: '30d', label: 'Last 30 Days' }, { id: '8w', label: 'Last 8 Weeks' }, { id: '1y', label: 'Last 1 Year' }, { id: 'all', label: 'All Time' }, { id: 'custom', label: 'Custom' }];
export default function FilterBar({ filters, setFilters, total, shown, onReset }: Props) {
  const set = (k: string, v: any) => setFilters((f: any) => ({ ...f, [k]: v }));
  return (
    <section className="card" style={{ padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>Filters & Time Window <span className="muted" style={{ fontWeight: 500 }}>({shown}/{total})</span></div><button type="button" className="btn-secondary" onClick={onReset} style={{ borderRadius: 8, padding: '6px 10px', fontSize: 12 }}>Reset filters</button></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>{LOOKBACKS.map((p) => (<button key={p.id} type="button" className={filters.preset === p.id ? 'btn-active' : 'btn-secondary'} style={{ borderRadius: 999, padding: '6px 10px', fontSize: 12 }} onClick={() => set('preset', p.id)}>{p.label}</button>))}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10, marginTop: 12 }}>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Target Metric</div><select value={filters.metric} onChange={(e) => set('metric', e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }}><option value="All">All metrics</option><option value="Activation">Activation</option><option value="Onboarding Churn">Onboarding Churn</option><option value="Repeat Booking">Repeat Booking</option><option value="Cancellation Rate">Cancellation Rate</option></select></label>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Source Channel</div><select value={filters.channel} onChange={(e) => set('channel', e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }}><option value="All">All channels</option><option value="Reddit">Reddit</option><option value="YouTube">YouTube</option><option value="Google Play">Google Play</option><option value="App Store">App Store</option><option value="Internal Docs">Internal Docs</option></select></label>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Confidence</div><select value={filters.confidence} onChange={(e) => set('confidence', e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }}><option value="All">All levels</option><option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option></select></label>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Keyword search</div><input value={filters.search} onChange={(e) => set('search', e.target.value)} placeholder="Search problems, JTBD..." style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} /></label>
      </div>
    </section>
  );
}
