import React from 'react';

type Props = { open: boolean; onClose: () => void; sourceStatus: any; sheetStatus: any; };

export default function PipelineInspector({ open, onClose, sourceStatus, sheetStatus }: Props) {
  if (!open) return null;
  return (
    <section className="card" style={{ padding: 16 }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 style={{ margin: 0, color: 'var(--ink-900)', fontSize: 18 }}>How It Works & Pipeline Inspector</h2>
          <p className="muted" style={{ marginTop: 4, marginBottom: 0, fontSize: 13 }}>5-step flow: Apify collection → Gemini extraction → batch Sheets sync → read-only dashboard → Q&A synthesis.</p>
        </div>
        <button type="button" className="btn-secondary" onClick={onClose} style={{ borderRadius: 8, padding: '6px 10px' }}>Close</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10, marginTop: 14 }}>
        {['Collect (Apify)', 'Extract (Gemini)', 'Batch Sync (Sheets)', 'Read (gviz)', 'Insights & Q&A'].map((step, idx) => (
          <div key={step} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, background: 'var(--purple-50)' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--purple-800)' }}>STEP {idx + 1}</div>
            <div style={{ marginTop: 4, fontWeight: 600, color: 'var(--ink-900)' }}>{step}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Source Status</div>
          <pre style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(sourceStatus || { message: 'No source status loaded yet.' }, null, 2)}</pre>
        </div>
        <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>Sheet Status</div>
          <pre style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', fontSize: 12 }}>{JSON.stringify(sheetStatus || { message: 'No sheet status loaded yet.' }, null, 2)}</pre>
        </div>
      </div>
    </section>
  );
}
