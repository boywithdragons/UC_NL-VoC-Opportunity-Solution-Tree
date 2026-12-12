import React, { useMemo, useState } from 'react';
export default function ImpactModelTab() {
  const [baseline, setBaseline] = useState(1000);
  const [liftPct, setLiftPct] = useState(8);
  const impact = useMemo(() => Math.round(((Number(baseline)||0)*(Number(liftPct)||0))/100), [baseline, liftPct]);
  return (
    <section className="card" style={{ padding: 14 }}>
      <h3 style={{ marginTop: 0, color: 'var(--ink-900)' }}>Impact Scenario Model</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Baseline monthly volume</div><input type="number" value={baseline} onChange={(e) => setBaseline(Number(e.target.value))} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} /></label>
        <label style={{ fontSize: 12 }}><div className="muted" style={{ marginBottom: 4 }}>Expected lift (%)</div><input type="number" value={liftPct} onChange={(e) => setLiftPct(Number(e.target.value))} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)' }} /></label>
      </div>
      <div style={{ marginTop: 12, border: '1px solid var(--border)', borderRadius: 10, padding: 12, background: 'var(--purple-50)' }}>Estimated monthly impact: <strong>{impact}</strong> units</div>
    </section>
  );
}
