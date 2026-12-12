import React from 'react';
type Props = { opportunities: number; signals: number; multiChannel: number; topScore: number | string; };
function KpiCard({ label, value, note }: { label: string; value: number | string; note: string }) {
  return (<div className="card" style={{ padding: 14 }}><div style={{ fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 700 }}>{label}</div><div style={{ marginTop: 6, fontSize: 28, fontWeight: 800, color: 'var(--ink-900)' }}>{value}</div><div className="muted" style={{ marginTop: 4, fontSize: 12 }}>{note}</div></div>);
}
export default function ExecutiveKpis({ opportunities, signals, multiChannel, topScore }: Props) {
  return (<section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}><KpiCard label="Opportunities" value={opportunities} note="In selected window" /><KpiCard label="Signals" value={signals} note="Extracted feedback units" /><KpiCard label="Multi-channel" value={multiChannel} note="Validated by 2+ channels" /><KpiCard label="Top priority score" value={topScore} note="Highest ranked opportunity" /></section>);
}
