import React from 'react';
type Props = { journeyRows: Array<Record<string, any>>; categoryRows: Array<Record<string, any>>; };
export default function ChannelJourneyGrid({ journeyRows, categoryRows }: Props) {
  return (
    <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <div className="card" style={{ padding: 14 }}>
        <div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>Channel × Journey Stage</div>
        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Signal volume by journey stage and channel.</div>
        <div style={{ marginTop: 10, overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead><tr><th style={{ textAlign: 'left', padding: 6 }}>Stage</th><th style={{ textAlign: 'right', padding: 6 }}>YouTube</th><th style={{ textAlign: 'right', padding: 6 }}>App Store</th><th style={{ textAlign: 'right', padding: 6 }}>Google Play</th><th style={{ textAlign: 'right', padding: 6 }}>Reddit</th><th style={{ textAlign: 'right', padding: 6 }}>Internal Docs</th></tr></thead>
            <tbody>{journeyRows.map((r) => (<tr key={r.stage}><td style={{ padding: 6, borderTop: '1px solid var(--border)' }}>{r.stage}</td><td style={{ padding: 6, borderTop: '1px solid var(--border)', textAlign: 'right' }}>{r.YouTube || 0}</td><td style={{ padding: 6, borderTop: '1px solid var(--border)', textAlign: 'right' }}>{r['App Store'] || 0}</td><td style={{ padding: 6, borderTop: '1px solid var(--border)', textAlign: 'right' }}>{r['Google Play'] || 0}</td><td style={{ padding: 6, borderTop: '1px solid var(--border)', textAlign: 'right' }}>{r.Reddit || 0}</td><td style={{ padding: 6, borderTop: '1px solid var(--border)', textAlign: 'right' }}>{r['Internal Docs'] || 0}</td></tr>))}</tbody>
          </table>
        </div>
      </div>
      <div className="card" style={{ padding: 14 }}>
        <div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>Service Category Breakdown</div>
        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Signals and average severity by service category.</div>
        <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
          {categoryRows.map((r) => (<div key={r.category} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}><strong>{r.category}</strong><span>{r.count} signals</span></div><div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Avg severity: {r.avgSeverity}</div></div>))}
          {!categoryRows.length && <div className="muted" style={{ fontSize: 12 }}>No category data in current window.</div>}
        </div>
      </div>
    </section>
  );
}
