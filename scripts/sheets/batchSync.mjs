import fs from 'node:fs';
import { google } from 'googleapis';

function readServiceAccountFromEnv() {
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '';
  const filePath = process.env.GOOGLE_SERVICE_ACCOUNT_FILE || '';
  if (rawJson) return JSON.parse(rawJson);
  if (filePath && fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  throw new Error('Missing Google service account credentials. Set GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_SERVICE_ACCOUNT_FILE.');
}
function toA1Range(tab, rows, cols = 26) {
  const endCol = String.fromCharCode(64 + Math.min(26, Math.max(1, cols)));
  return `${tab}!A1:${endCol}${Math.max(1, rows)}`;
}
export async function batchSyncToSheets({ spreadsheetId, rawRows = [], signalRows = [], matrixRows = [] }) {
  if (!spreadsheetId) throw new Error('GOOGLE_SHEET_ID is required.');
  const creds = readServiceAccountFromEnv();
  const auth = new google.auth.JWT({ email: creds.client_email, key: creds.private_key, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const sheets = google.sheets({ version: 'v4', auth });
  const rawHeader = ['voc_id', 'source_channel', 'source_url', 'author_hash', 'published_at', 'ingested_at', 'raw_text', 'service_category', 'journey_stage'];
  const signalHeader = ['signal_id', 'voc_id', 'recurring_problem', 'blocked_jtbd', 'severity_score', 'channel_weight', 'evidence_weight', 'target_metric', 'extracted_quote', 'processed_at', 'service_category', 'journey_stage', 'silent_churn'];
  const matrixHeader = ['opp_id', 'opportunity_title', 'recurring_problem_summary', 'blocked_jtbd', 'channels_present', 'channel_count', 'weighted_evidence_score', 'avg_severity', 'target_business_metric', 'estimated_metric_lift', 'testable_hypothesis', 'confidence_level', 'priority_rank_score', 'latest_evidence_date', 'sample_quotes_json'];
  const rawValues = [rawHeader, ...rawRows.map((r) => rawHeader.map((h) => r[h] ?? ''))];
  const signalValues = [signalHeader, ...signalRows.map((r) => signalHeader.map((h) => r[h] ?? ''))];
  const matrixValues = [matrixHeader, ...matrixRows.map((r) => matrixHeader.map((h) => Array.isArray(r[h]) ? JSON.stringify(r[h]) : r[h] ?? ''))];
  const data = [
    { range: toA1Range('raw_voc', rawValues.length, rawHeader.length), values: rawValues },
    { range: toA1Range('ai_signals', signalValues.length, signalHeader.length), values: signalValues },
    { range: toA1Range('opportunity_matrix', matrixValues.length, matrixHeader.length), values: matrixValues }
  ];
  await sheets.spreadsheets.values.batchUpdate({ spreadsheetId, requestBody: { valueInputOption: 'RAW', data } });
  return { updatedRanges: data.map((d) => d.range), rows: { raw_voc: Math.max(0, rawValues.length - 1), ai_signals: Math.max(0, signalValues.length - 1), opportunity_matrix: Math.max(0, matrixValues.length - 1) } };
}
