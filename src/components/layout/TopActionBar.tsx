import React from 'react';
import { ExternalLink, Github, HelpCircle, Link2, Play, Radio } from 'lucide-react';

type Props = {
  lastUpdatedLabel: string;
  activeDrawer: string | null;
  onOpenPreloaded: () => void;
  onOpenDrawer: (id: string) => void;
  onOpenSheet: () => void;
};

export default function TopActionBar({ lastUpdatedLabel, activeDrawer, onOpenPreloaded, onOpenDrawer, onOpenSheet }: Props) {
  const iconBtn = (id: string, label: string, icon: React.ReactNode, onClick: () => void) => (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border ${activeDrawer === id ? 'btn-active' : 'btn-secondary'}`} aria-label={label} title={label}>
      {icon}
      <span className="hidden xl:inline">{label}</span>
    </button>
  );
  return (
    <header className="card" style={{ padding: 16 }}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 style={{ margin: 0, fontSize: 22, color: 'var(--ink-900)' }}>Urban Company — VoC Opportunity Solution Tree</h1>
            <span className="badge">Apify + Gemini + Sheets</span>
          </div>
          <p className="muted" style={{ marginTop: 6, marginBottom: 0, fontSize: 13 }}>Continuous discovery dashboard for prioritized opportunities, friction patterns, and service improvements.</p>
          <div style={{ marginTop: 12 }}>
            <button type="button" className="btn-primary" onClick={onOpenPreloaded} style={{ borderRadius: 10, padding: '8px 12px', fontWeight: 700 }}>Pre-loaded Data</button>
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Last Updated: {lastUpdatedLabel}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-start lg:justify-end">
          {iconBtn('run-live-report', 'Run Live Report', <Radio size={16} />, () => onOpenDrawer('run-live-report'))}
          {iconBtn('connect-sheet', 'Connect Google Sheet', <Link2 size={16} />, () => onOpenDrawer('connect-sheet'))}
          {iconBtn('open-sheet', 'Open Google Sheet', <ExternalLink size={16} />, onOpenSheet)}
          {iconBtn('how-it-works', 'How It Works', <HelpCircle size={16} />, () => onOpenDrawer('how-it-works'))}
          {iconBtn('github-pat', 'Get GitHub PAT', <Github size={16} />, () => onOpenDrawer('github-pat'))}
          {iconBtn('run-live', 'Run Live', <Play size={16} />, () => onOpenDrawer('run-live'))}
        </div>
      </div>
    </header>
  );
}
