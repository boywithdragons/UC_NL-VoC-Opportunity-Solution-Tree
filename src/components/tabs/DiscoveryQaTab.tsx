import React, { useState } from 'react';
import { synthesizeDiscoveryAnswers } from '../../services/geminiQaService';
type Props = { dataset: { sourceLabel: string; records: any[] } };
export default function DiscoveryQaTab({ dataset }: Props) {
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<any>(null);
  const run = async () => { setLoading(true); try { setOutput(await synthesizeDiscoveryAnswers(dataset)); } finally { setLoading(false); } };
  return (
    <section className="card" style={{ padding: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div><h3 style={{ margin: 0, color: 'var(--ink-900)' }}>Discovery Q&A (8 Questions)</h3><p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>Synthesizes answers from active dataset ({dataset.sourceLabel}).</p></div>
        <button type="button" className={loading ? 'btn-active' : 'btn-primary'} onClick={run} style={{ borderRadius: 8, padding: '8px 12px', fontWeight: 700 }}>{loading ? 'Synthesizing...' : 'Generate answers'}</button>
      </div>
      <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
        {(output?.answers || []).map((a: any, idx: number) => (<div key={a.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}><div style={{ fontSize: 12, color: 'var(--purple-800)', fontWeight: 700 }}>Q{idx + 1}</div><div style={{ fontWeight: 700, marginTop: 4 }}>{a.question}</div><p style={{ marginTop: 6, marginBottom: 6, fontSize: 13 }}>{a.answer}</p><div className="muted" style={{ fontSize: 11 }}>Channel counts: {JSON.stringify(a.channelCounts || {})}</div></div>))}
        {!output && <div className="muted" style={{ fontSize: 12 }}>Click “Generate answers” to produce the 8-question synthesis.</div>}
      </div>
    </section>
  );
}
