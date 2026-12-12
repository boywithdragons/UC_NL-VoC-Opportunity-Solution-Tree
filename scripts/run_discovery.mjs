#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import bundledDocs from '../src/data/bundledInternalDocs.json' with { type: 'json' };
import { collectRedditRecords } from './collectors/apifyReddit.mjs';
import { collectPlayStoreRecords } from './collectors/apifyPlayStore.mjs';
import { collectAppStoreRecords } from './collectors/apifyAppStore.mjs';
import { collectYoutubeRecords } from './collectors/apifyYoutube.mjs';
import { extractSignalsWithGemini } from './llm/geminiExtractor.mjs';
import { batchSyncToSheets } from './sheets/batchSync.mjs';

function nowIso() { return new Date().toISOString(); }
function readArg(name, fallback = '') { const idx = process.argv.indexOf(name); if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1]; return fallback; }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function normalizeChannel(v) { const s = cleanText(v).toLowerCase(); if (s === 'reddit') return 'Reddit'; if (s === 'youtube') return 'YouTube'; if (s === 'app store' || s === 'appstore') return 'App Store'; if (s === 'google play' || s === 'googleplay') return 'Google Play'; return 'Internal Docs'; }

function localFallbackSignals(records) {
  const signals = [];
  for (const r of records) {
    const text = cleanText(r.raw_text).toLowerCase();
    let problem = 'General service experience friction';
    let jtbd = 'Complete the service reliably with clear expectations';
    let metric = 'Repeat Booking';
    let severity = 3;
    if (text.includes('cancel')) { problem = 'Cancellation and rescheduling friction'; jtbd = 'Book and complete service without disruptions'; metric = 'Cancellation Rate'; severity = 4; }
    else if (text.includes('price') || text.includes('expensive')) { problem = 'Pricing transparency concerns'; jtbd = 'Understand and trust final service pricing'; metric = 'Activation'; severity = 4; }
    else if (text.includes('late') || text.includes('delay')) { problem = 'Professional arrival reliability issues'; jtbd = 'Get timely service at promised slot'; metric = 'Repeat Booking'; severity = 4; }
    else if (text.includes('quality') || text.includes('bad service')) { problem = 'Inconsistent service quality'; jtbd = 'Receive consistently good service outcomes'; metric = 'Repeat Booking'; severity = 5; }
    const channel = normalizeChannel(r.source_channel);
    const channelWeight = channel === 'YouTube' ? 1.1 : channel === 'Reddit' ? 1.15 : channel === 'App Store' || channel === 'Google Play' ? 1.2 : 1.3;
    signals.push({ signal_id: `sig_${r.voc_id}`, voc_id: r.voc_id, recurring_problem: problem, blocked_jtbd: jtbd, severity_score: severity, channel_weight: channelWeight, evidence_weight: Number((severity * channelWeight).toFixed(2)), target_metric: metric, extracted_quote: cleanText(r.raw_text).slice(0, 220), processed_at: nowIso(), service_category: r.service_category || 'Cleaning', journey_stage: r.journey_stage || 'Fulfillment', silent_churn: false, source_channel: channel });
  }
  return signals;
}

function buildOpportunityMatrix(rawVoc, signals) {
  const grouped = new Map();
  for (const s of signals) { const key = `${s.recurring_problem}__${s.target_metric}`; if (!grouped.has(key)) grouped.set(key, []); grouped.get(key).push(s); }
  const matrix = [];
  for (const [key, rows] of grouped.entries()) {
    const channels = Array.from(new Set(rows.map((r) => r.source_channel || 'Internal Docs')));
    const avgSev = rows.reduce((a, b) => a + Number(b.severity_score || 0), 0) / Math.max(1, rows.length);
    const weightedEvidence = rows.reduce((a, b) => a + Number(b.evidence_weight || 0), 0);
    const confidence = rows.length >= 4 && channels.length >= 3 ? 'High' : rows.length >= 2 && channels.length >= 2 ? 'Medium' : 'Low';
    const confidenceMult = confidence === 'High' ? 100 : confidence === 'Medium' ? 65 : 35;
    const breadth = channels.length === 1 ? 10 : channels.length === 2 ? 30 : channels.length === 3 ? 45 : 60;
    const score = Number(((weightedEvidence * 0.35) + (avgSev * 20 * 0.30) + (breadth * 0.20) + (confidenceMult * 0.15)).toFixed(2));
    const first = rows[0];
    matrix.push({ opp_id: `opp_${Buffer.from(key).toString('base64url').slice(0, 24)}`, opportunity_title: first.recurring_problem, recurring_problem_summary: first.recurring_problem, blocked_jtbd: first.blocked_jtbd, channels_present: channels, channel_count: channels.length, weighted_evidence_score: Number(weightedEvidence.toFixed(2)), avg_severity: Number(avgSev.toFixed(2)), target_business_metric: first.target_metric, estimated_metric_lift: 'TBD', testable_hypothesis: `If we reduce ${first.recurring_problem.toLowerCase()}, ${first.target_metric.toLowerCase()} improves.`, confidence_level: confidence, priority_rank_score: score, latest_evidence_date: rows.map((r) => r.processed_at).sort().slice(-1)[0] || nowIso(), sample_quotes_json: rows.slice(0, 3).map((r) => ({ quote: r.extracted_quote, channel: r.source_channel })) });
  }
  matrix.sort((a, b) => b.priority_rank_score - a.priority_rank_score);
  return matrix;
}

async function main() {
  const collectOnly = process.argv.includes('--collect-only');
  const maxItems = Number(process.env.APIFY_MAX_ITEMS_PER_SOURCE || 40);
  const apifyToken = process.env.APIFY_TOKEN || '';
  const [reddit, play, appstore, youtube] = await Promise.all([
    collectRedditRecords({ apifyToken, maxItems }),
    collectPlayStoreRecords({ apifyToken, maxItems }),
    collectAppStoreRecords({ apifyToken, maxItems }),
    collectYoutubeRecords({ apifyToken, maxItems, videoUrls: (process.env.YOUTUBE_VIDEO_URLS || '').split(',').map((s) => s.trim()).filter(Boolean) })
  ]);
  const warnings = [...reddit.warnings, ...play.warnings, ...appstore.warnings, ...youtube.warnings];
  const rawVoc = [
    ...reddit.records, ...play.records, ...appstore.records, ...youtube.records,
    ...bundledDocs.map((d) => ({ voc_id: d.id, source_channel: 'Internal Docs', source_url: d.source_url, author_hash: d.author_hash, published_at: d.published_at, ingested_at: d.ingested_at || nowIso(), raw_text: d.raw_text, service_category: d.service_category || '', journey_stage: d.journey_stage || '' }))
  ];
  let signals = [];
  try { signals = await extractSignalsWithGemini(rawVoc, { apiKey: process.env.GEMINI_API_KEY, model: 'gemini-2.5-flash' }); }
  catch (error) { warnings.push(`Gemini extraction failed, using fallback: ${error.message}`); signals = localFallbackSignals(rawVoc); }
  const matrix = buildOpportunityMatrix(rawVoc, signals);
  const snapshot = { meta: { generated_at: nowIso(), source: 'apify_gemini_pipeline', lookback_window_days: Number(readArg('--lookbackDays', '365')), notes: 'Pipeline output generated via scripts/run_discovery.mjs' }, raw_voc: rawVoc, ai_signals: signals, opportunity_matrix: matrix, pipeline_warnings: warnings };
  fs.mkdirSync(path.resolve('public/data'), { recursive: true });
  fs.mkdirSync(path.resolve('src/data'), { recursive: true });
  fs.writeFileSync(path.resolve('public/data/ost_snapshot.json'), JSON.stringify(snapshot, null, 2));
  fs.writeFileSync(path.resolve('src/data/ost_snapshot.json'), JSON.stringify(snapshot, null, 2));
  fs.writeFileSync(path.resolve('public/source_status.json'), JSON.stringify({ generated_at: nowIso(), counts: { raw_voc: rawVoc.length, ai_signals: signals.length, opportunity_matrix: matrix.length }, warnings }, null, 2));
  if (!collectOnly) {
    try { const sync = await batchSyncToSheets({ spreadsheetId: process.env.GOOGLE_SHEET_ID || '', rawRows: rawVoc, signalRows: signals, matrixRows: matrix }); fs.writeFileSync(path.resolve('public/sheet_status.json'), JSON.stringify({ generated_at: nowIso(), ok: true, sync }, null, 2)); }
    catch (error) { fs.writeFileSync(path.resolve('public/sheet_status.json'), JSON.stringify({ generated_at: nowIso(), ok: false, error: error.message }, null, 2)); warnings.push(`Sheets sync failed: ${error.message}`); }
  } else { fs.writeFileSync(path.resolve('public/sheet_status.json'), JSON.stringify({ generated_at: nowIso(), ok: true, skipped: true }, null, 2)); }
  console.log(JSON.stringify({ ok: true, counts: { raw_voc: rawVoc.length, ai_signals: signals.length, opportunity_matrix: matrix.length }, warningsCount: warnings.length }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
