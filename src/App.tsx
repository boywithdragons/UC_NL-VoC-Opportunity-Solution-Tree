import React, { useEffect, useMemo, useState } from 'react';
import TopActionBar from './components/layout/TopActionBar';
import PipelineInspector from './components/layout/PipelineInspector';
import ExecutiveKpis from './components/dashboard/ExecutiveKpis';
import ChannelJourneyGrid from './components/dashboard/ChannelJourneyGrid';
import FilterBar from './components/dashboard/FilterBar';
import PriorityMatrixTab from './components/tabs/PriorityMatrixTab';
import OstTreeTab from './components/tabs/OstTreeTab';
import DiscoveryQaTab from './components/tabs/DiscoveryQaTab';
import ImpactModelTab from './components/tabs/ImpactModelTab';
import ConnectSheetModal from './components/modals/ConnectSheetModal';
import EvidenceDrawer from './components/EvidenceDrawer';
import bundledSnapshot from './data/ost_snapshot.json';
import { buildCategoryBreakdown, buildChannelJourneyBreakdown, computeOpportunityMatrix, daysFromPreset, formatDateTime } from './lib/ost';
import { fetchSheetRows, getDefaultSheetId } from './services/sheetsReader';

const DEFAULT_FILTERS = { preset: '1y', customValue: 365, customUnit: 'days', metric: 'All', channel: 'All', confidence: 'All', search: '' };

export default function App() {
  const [data, setData] = useState<any>(bundledSnapshot as any);
  const [filters, setFilters] = useState<any>(DEFAULT_FILTERS);
  const [selected, setSelected] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'priority' | 'ost' | 'qa' | 'impact'>('priority');
  const [activeDrawer, setActiveDrawer] = useState<string | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(true);
  const [sourceStatus, setSourceStatus] = useState<any>(null);
  const [sheetStatus, setSheetStatus] = useState<any>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [maskedSheetInput, setMaskedSheetInput] = useState('');
  const [loadingSheet, setLoadingSheet] = useState(false);

  const defaultSheetId = getDefaultSheetId();

  useEffect(() => {
    fetch(`./source_status.json?ts=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setSourceStatus(j)).catch(() => {});
    fetch(`./sheet_status.json?ts=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => j && setSheetStatus(j)).catch(() => {});
  }, []);

  const lookbackDays = useMemo(() => {
    if (filters.preset === 'custom') {
      const n = Math.max(1, Number(filters.customValue || 1));
      return filters.customUnit === 'weeks' ? n * 7 : n;
    }
    return daysFromPreset(filters.preset);
  }, [filters]);

  const refDate = data?.meta?.generated_at || '2026-04-10T00:00:00Z';
  const matrix = useMemo(() => computeOpportunityMatrix(data?.raw_voc || [], data?.ai_signals || [], lookbackDays, refDate), [data, lookbackDays, refDate]);
  const filtered = useMemo(() => matrix.filter((o: any) => {
    if (filters.metric !== 'All' && o.target_business_metric !== filters.metric) return false;
    if (filters.channel !== 'All' && !(o.channels_present || []).includes(filters.channel)) return false;
    if (filters.confidence !== 'All' && o.confidence_level !== filters.confidence) return false;
    if (filters.search) {
      const q = String(filters.search).toLowerCase();
      const hay = [o.opportunity_title, o.recurring_problem_summary, o.blocked_jtbd, o.target_business_metric].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }), [matrix, filters]);

  const journeyRows = useMemo(() => buildChannelJourneyBreakdown(data?.raw_voc || [], data?.ai_signals || [], lookbackDays, refDate), [data, lookbackDays, refDate]);
  const categoryRows = useMemo(() => buildCategoryBreakdown(data?.raw_voc || [], data?.ai_signals || [], lookbackDays, refDate), [data, lookbackDays, refDate]);
  const kpis = useMemo(() => {
    const signals = filtered.reduce((s: number, o: any) => s + Number(o.mention_volume || 0), 0);
    return { opportunities: filtered.length, signals, multiChannel: filtered.filter((o: any) => Number(o.channel_count || 0) >= 2).length, topScore: filtered[0]?.priority_rank_score || 0 };
  }, [filtered]);

  const onOpenDrawer = (id: string) => {
    setActiveDrawer(id);
    if (id === 'how-it-works') { setShowHowItWorks(true); setActiveTab('priority'); setTimeout(() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); return; }
    if (id === 'connect-sheet') { setShowConnectModal(true); return; }
    if (id === 'open-sheet') { window.open(`https://docs.google.com/spreadsheets/d/${defaultSheetId}/edit`, '_blank', 'noopener,noreferrer'); return; }
    if (id === 'run-live-report' || id === 'run-live') { setActiveTab('priority'); setTimeout(() => document.getElementById('pipeline-status')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); }
    if (id === 'github-pat') { window.open('https://github.com/settings/tokens', '_blank', 'noopener,noreferrer'); }
  };

  const onLoadSheet = async () => {
    setLoadingSheet(true);
    try {
      const rawRows = await fetchSheetRows(maskedSheetInput || defaultSheetId, 'raw_voc');
      const signalRows = await fetchSheetRows(maskedSheetInput || defaultSheetId, 'ai_signals');
      setData((prev: any) => ({ ...prev, meta: { ...(prev?.meta || {}), source: 'preloaded_sheet_gviz', generated_at: new Date().toISOString() }, raw_voc: rawRows, ai_signals: signalRows }));
      setShowConnectModal(false); setMaskedSheetInput(''); setActiveDrawer(null);
    } catch (e: any) { alert(`Could not load sheet: ${e.message}`); } finally { setLoadingSheet(false); }
  };

  const lastUpdatedLabel = formatDateTime(data?.meta?.generated_at || new Date().toISOString());

  return (
    <div style={{ maxWidth: 1480, margin: '0 auto', padding: 16, display: 'grid', gap: 14 }}>
      <TopActionBar lastUpdatedLabel={lastUpdatedLabel} activeDrawer={activeDrawer} onOpenPreloaded={() => { setData(bundledSnapshot as any); setActiveDrawer('preloaded'); }} onOpenDrawer={onOpenDrawer} onOpenSheet={() => window.open(`https://docs.google.com/spreadsheets/d/${defaultSheetId}/edit`, '_blank', 'noopener,noreferrer')} />
      <ExecutiveKpis opportunities={kpis.opportunities} signals={kpis.signals} multiChannel={kpis.multiChannel} topScore={kpis.topScore} />
      <ChannelJourneyGrid journeyRows={journeyRows} categoryRows={categoryRows} />
      <FilterBar filters={filters} setFilters={setFilters} total={matrix.length} shown={filtered.length} onReset={() => setFilters(DEFAULT_FILTERS)} />
      <div id="how-it-works"><PipelineInspector open={showHowItWorks} onClose={() => setShowHowItWorks(false)} sourceStatus={sourceStatus} sheetStatus={sheetStatus} /></div>
      <div id="pipeline-status" className="card" style={{ padding: 14 }}><div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>Live Pipeline Status</div><p className="muted" style={{ marginTop: 6, marginBottom: 0, fontSize: 13 }}>Run collection and sync via GitHub Actions workflow <code>sync-voc.yml</code>. This UI reads published status/snapshot JSON.</p></div>
      <section className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {[['priority', 'Priority Matrix'], ['ost', 'OST Tree'], ['qa', 'Discovery Q&A'], ['impact', 'Impact Scenario Model']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => setActiveTab(id as any)} className={activeTab === id ? 'btn-active' : 'btn-secondary'} style={{ borderRadius: 8, padding: '8px 12px', fontWeight: 700 }}>{label}</button>
          ))}
        </div>
        {activeTab === 'priority' && <PriorityMatrixTab rows={filtered} onSelect={setSelected} />}
        {activeTab === 'ost' && <OstTreeTab rows={filtered} onSelect={setSelected} />}
        {activeTab === 'qa' && <DiscoveryQaTab dataset={{ sourceLabel: data?.meta?.source || 'bundled_snapshot', records: data?.ai_signals?.length ? data.ai_signals : data?.raw_voc || [] }} precomputed={data?.discovery_qa || null} />}
        {activeTab === 'impact' && <ImpactModelTab />}
      </section>
      <ConnectSheetModal open={showConnectModal} maskedValue={maskedSheetInput} onChangeMasked={setMaskedSheetInput} onClose={() => setShowConnectModal(false)} onLoad={onLoadSheet} loading={loadingSheet} />
      {selected && <EvidenceDrawer opp={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
