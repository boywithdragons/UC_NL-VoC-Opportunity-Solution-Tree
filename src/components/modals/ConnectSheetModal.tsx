import React from 'react';
type Props = { open: boolean; maskedValue: string; onChangeMasked: (v: string) => void; onClose: () => void; onLoad: () => void; loading?: boolean; };
export default function ConnectSheetModal({ open, maskedValue, onChangeMasked, onClose, onLoad, loading }: Props) {
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 60 }}>
      <div className="card" style={{ width: '100%', maxWidth: 560, padding: 16 }}>
        <h3 style={{ marginTop: 0, color: 'var(--ink-900)' }}>Connect Google Sheet</h3>
        <p className="muted" style={{ fontSize: 13 }}>Input is masked and copy-protected.</p>
        <input type="password" value={maskedValue} onChange={(e) => onChangeMasked(e.target.value)} onCopy={(e) => e.preventDefault()} onCut={(e) => e.preventDefault()} onContextMenu={(e) => e.preventDefault()} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--border)', userSelect: 'none' }} placeholder="••••••••••••" />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
          <button type="button" className="btn-secondary" onClick={onClose} style={{ borderRadius: 8, padding: '8px 12px' }}>Cancel</button>
          <button type="button" className={loading ? 'btn-active' : 'btn-primary'} onClick={onLoad} style={{ borderRadius: 8, padding: '8px 12px', fontWeight: 700 }}>{loading ? 'Loading...' : 'Load sheet'}</button>
        </div>
      </div>
    </div>
  );
}
