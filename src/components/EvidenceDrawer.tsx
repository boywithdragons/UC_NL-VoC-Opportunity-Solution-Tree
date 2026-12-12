import React from 'react';
type Props = { opp: any; onClose: () => void; };
export default function EvidenceDrawer({ opp, onClose }: Props) {
  if (!opp) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', justifyContent: 'flex-end', zIndex: 70 }}>
      <div style={{ width: '100%', maxWidth: 560, background: '#fff', height: '100%', padding: 16, overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <h3 style={{ margin: 0, color: 'var(--ink-900)' }}>Evidence</h3>
          <button type="button" className="btn-secondary" onClick={onClose} style={{ borderRadius: 8, padding: '6px 10px' }}>Close</button>
        </div>
        <p style={{ marginTop: 10, fontWeight: 700 }}>{opp.opportunity_title || opp.recurring_problem_summary || 'Opportunity'}</p>
        <p className="muted" style={{ fontSize: 13 }}>Metric: {opp.target_business_metric || 'n/a'} | Confidence: {opp.confidence_level || 'n/a'}</p>
        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Sample quotes</div>
          {(opp.sample_quotes || []).length ? (
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {(opp.sample_quotes || []).map((q: any, idx: number) => (<li key={idx} style={{ marginBottom: 8, fontSize: 13 }}>“{typeof q === 'string' ? q : q.quote || JSON.stringify(q)}”</li>))}
            </ul>
          ) : (<div className="muted" style={{ fontSize: 12 }}>No quotes available.</div>)}
        </div>
      </div>
    </div>
  );
}
