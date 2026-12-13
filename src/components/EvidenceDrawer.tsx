import React from 'react';

type Props = { opp: any; onClose: () => void };

function Chip({ label, tone = 'purple' }: { label: string; tone?: 'purple' | 'ink' | 'amber' | 'green' }) {
  const palette = {
    purple: { background: 'var(--purple-100)', color: 'var(--purple-800)', borderColor: 'var(--purple-200)' },
    ink: { background: '#F4F4F5', color: '#3F3F46', borderColor: '#E4E4E7' },
    amber: { background: '#FFFBEB', color: '#92400E', borderColor: '#FDE68A' },
    green: { background: '#ECFDF5', color: '#065F46', borderColor: '#A7F3D0' }
  } as const;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', borderRadius: 999, padding: '2px 9px', fontSize: 11, fontWeight: 600, border: '1px solid', ...palette[tone] }}>
      {label}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '8px 10px', background: 'var(--purple-50)' }}>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: 'var(--purple-800)' }}>{label}</div>
      <div style={{ marginTop: 2, fontSize: 13, fontWeight: 700, color: 'var(--ink-900)' }}>{value || 'n/a'}</div>
    </div>
  );
}

export default function EvidenceDrawer({ opp, onClose }: Props) {
  if (!opp) return null;

  const evidence = Array.isArray(opp.evidence_items) ? opp.evidence_items : [];
  const fallbackQuotes = Array.isArray(opp.sample_quotes) ? opp.sample_quotes : [];

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(30,27,75,0.42)', display: 'flex', justifyContent: 'flex-end', zIndex: 70 }}>
      <div className="scrollbar-thin" style={{ width: '100%', maxWidth: 640, background: '#fff', height: '100%', padding: 18, overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--purple-700)' }}>AI evidence log</div>
            <h3 style={{ margin: '4px 0 0', color: 'var(--ink-900)', fontSize: 18 }}>{opp.opportunity_title || opp.recurring_problem_summary || 'Opportunity'}</h3>
          </div>
          <button type="button" className="btn-secondary" onClick={onClose} style={{ borderRadius: 8, padding: '6px 10px' }}>Close</button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <Chip label={`Metric: ${opp.target_business_metric || 'n/a'}`} />
          {opp.confidence_level && <Chip label={`Confidence: ${opp.confidence_level}`} tone="green" />}
          {typeof opp.avg_severity === 'number' && <Chip label={`Avg severity: ${opp.avg_severity}/5`} tone="amber" />}
          {typeof opp.mention_volume === 'number' && <Chip label={`Signals: ${opp.mention_volume}`} tone="ink" />}
          <Chip label={`Channels: ${(opp.channels_present || []).join(', ') || 'n/a'}`} tone="ink" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8, marginTop: 12 }}>
          <Stat label="Priority score" value={opp.priority_rank_score} />
          <Stat label="Weighted evidence" value={opp.weighted_evidence_score} />
          <Stat label="Latest evidence" value={opp.latest_evidence_date ? String(opp.latest_evidence_date).slice(0, 10) : 'n/a'} />
          <Stat label="Estimated lift" value={opp.estimated_metric_lift} />
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Blocked job-to-be-done</div>
          <div style={{ marginTop: 4, border: '1px solid var(--border)', borderRadius: 10, padding: 10, fontSize: 13, background: 'var(--purple-50)' }}>
            {opp.blocked_jtbd || 'JTBD not provided'}
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Testable hypothesis</div>
          <div style={{ marginTop: 4, border: '1px solid var(--border)', borderRadius: 10, padding: 10, fontSize: 13 }}>
            {opp.testable_hypothesis || 'Hypothesis not generated'}
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>Extracted evidence ({evidence.length})</div>
          <div className="muted" style={{ fontSize: 11, marginBottom: 8 }}>Each row is one Gemini extraction joined to its raw verbatim. Click the source link to open the original record.</div>

          {evidence.length ? evidence.map((item: any, idx: number) => {
            const raw = item.raw || {};
            return (
              <div key={item.signal_id || idx} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, marginBottom: 8 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                  <Chip label={item.source_channel || raw.source_channel || 'Unknown'} />
                  <Chip label={`Severity ${item.severity_score ?? '?'}/5`} tone="amber" />
                  <Chip label={item.journey_stage || raw.journey_stage || 'n/a'} tone="ink" />
                  <Chip label={item.service_category || raw.service_category || 'n/a'} tone="ink" />
                  {item.silent_churn && <Chip label="Silent churn" tone="green" />}
                  {item.extraction_source && <Chip label={item.extraction_source === 'gemini' ? `Gemini${item.extraction_model ? ` · ${item.extraction_model}` : ''}` : `Extraction: ${item.extraction_source}`} tone={item.extraction_source === 'gemini' ? 'green' : 'ink'} />}
                </div>

                <div style={{ fontSize: 13, color: 'var(--ink-900)', fontStyle: 'italic' }}>
                  “{item.extracted_quote || raw.raw_text || 'No quote'}”
                </div>

                <div style={{ marginTop: 6, fontSize: 12 }}><strong>Problem:</strong> {item.recurring_problem || 'n/a'}</div>
                {item.problem_detail && <div style={{ marginTop: 2, fontSize: 12 }}><strong>Specific issue:</strong> {item.problem_detail}</div>}
                <div style={{ marginTop: 2, fontSize: 12 }}><strong>JTBD:</strong> {item.blocked_jtbd || 'n/a'}</div>
                <div style={{ marginTop: 2, fontSize: 12 }}><strong>Target metric:</strong> {item.target_metric || 'n/a'}</div>

                <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11 }} className="muted">
                  {raw.published_at && <span>Published: {String(raw.published_at).slice(0, 10)}</span>}
                  {raw.source_url && <a href={raw.source_url} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--purple-700)', fontWeight: 600 }}>Open source ↗</a>}
                  {typeof item.evidence_weight === 'number' && <span>Evidence weight: {item.evidence_weight}</span>}
                </div>
              </div>
            );
          }) : (
            fallbackQuotes.length ? fallbackQuotes.map((quote: any, idx: number) => (
              <div key={idx} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, marginBottom: 8 }}>
                <div style={{ fontSize: 13, fontStyle: 'italic' }}>“{typeof quote === 'string' ? quote : quote.quote || JSON.stringify(quote)}”</div>
                {quote.url && <a href={quote.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: 'var(--purple-700)' }}>Open source ↗</a>}
              </div>
            )) : <div className="muted" style={{ fontSize: 12 }}>No evidence items available.</div>
          )}
        </div>
      </div>
    </div>
  );
}
