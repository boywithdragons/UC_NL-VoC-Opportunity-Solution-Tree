import React from 'react';
type Props = { rows: any[]; onSelect: (row: any) => void; };
export default function OstTreeTab({ rows, onSelect }: Props) {
  return (
    <section className="card" style={{ padding: 14 }}>
      <h3 style={{ marginTop: 0, color: 'var(--ink-900)' }}>Opportunity Solution Tree</h3>
      <p className="muted" style={{ fontSize: 13 }}>Click an opportunity in the Priority Matrix to inspect evidence details.</p>
      <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
        {rows.slice(0, 20).map((r) => (
          <button key={r.opp_id} type="button" onClick={() => onSelect(r)} className="btn-secondary" style={{ textAlign: 'left', borderRadius: 10, padding: 10 }}>
            <div style={{ fontWeight: 700 }}>{r.opportunity_title}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{r.target_business_metric} | Score {r.priority_rank_score} | Channels {(r.channels_present || []).join(', ') || 'n/a'}</div>
          </button>
        ))}
        {!rows.length && <div className="muted" style={{ fontSize: 12 }}>No opportunities for current filters.</div>}
      </div>
    </section>
  );
}
