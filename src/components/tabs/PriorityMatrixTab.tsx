import React from 'react';
type Props = { rows: any[]; onSelect: (row: any) => void; };
export default function PriorityMatrixTab({ rows, onSelect }: Props) {
  return (
    <section className="card" style={{ padding: 14 }}>
      <h3 style={{ marginTop: 0, color: 'var(--ink-900)' }}>Priority Matrix</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead><tr><th style={{ textAlign: 'left', padding: 8 }}>Rank</th><th style={{ textAlign: 'left', padding: 8 }}>Opportunity</th><th style={{ textAlign: 'left', padding: 8 }}>Metric</th><th style={{ textAlign: 'left', padding: 8 }}>Channels</th><th style={{ textAlign: 'right', padding: 8 }}>Score</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r.opp_id} style={{ cursor: 'pointer' }} onClick={() => onSelect(r)}><td style={{ padding: 8, borderTop: '1px solid var(--border)' }}>{r.rank}</td><td style={{ padding: 8, borderTop: '1px solid var(--border)' }}>{r.opportunity_title}</td><td style={{ padding: 8, borderTop: '1px solid var(--border)' }}>{r.target_business_metric}</td><td style={{ padding: 8, borderTop: '1px solid var(--border)' }}>{(r.channels_present || []).join(', ')}</td><td style={{ padding: 8, borderTop: '1px solid var(--border)', textAlign: 'right', fontWeight: 700 }}>{r.priority_rank_score}</td></tr>))}</tbody>
        </table>
      </div>
      {!rows.length && <p className="muted" style={{ marginBottom: 0 }}>No opportunities match current filters.</p>}
    </section>
  );
}
