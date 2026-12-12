import fs from 'node:fs';

function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function normalizeCategory(raw) {
  const s = cleanText(raw).toLowerCase();
  if (!s) return 'Cleaning';
  if (s.includes('salon')) return 'Salon';
  if (s.includes('clean')) return 'Cleaning';
  if (s.includes('appliance') || s.includes('ac ') || s.includes('repair')) return 'Appliance Repair';
  if (s.includes('plumb')) return 'Plumbing';
  if (s.includes('paint')) return 'Painting';
  return 'Cleaning';
}
function normalizeJourney(raw) {
  const s = cleanText(raw).toLowerCase();
  if (!s) return 'Fulfillment';
  if (s.includes('discover')) return 'Discovery';
  if (s.includes('book')) return 'Booking';
  if (s.includes('onboard')) return 'Onboarding';
  if (s.includes('post')) return 'Post-Service';
  return 'Fulfillment';
}
function normalizeMetric(raw) {
  const s = cleanText(raw).toLowerCase();
  if (s.includes('activation')) return 'Activation';
  if (s.includes('onboarding')) return 'Onboarding Churn';
  if (s.includes('cancel')) return 'Cancellation Rate';
  return 'Repeat Booking';
}
function buildPrompt(records) {
  const compact = records.slice(0, 120).map((r, idx) => ({ idx, source_channel: r.source_channel || '', rating: r.rating ?? null, raw_text: cleanText(r.raw_text).slice(0, 500) }));
  return [
    'You are a product discovery analyst for Urban Company.',
    'Extract structured VoC signals from the records below.',
    'Return STRICT JSON only: {"items":[{"idx":number,"is_relevant":boolean,"recurring_problem":string,"blocked_jtbd":string,"severity_score":number,"target_metric":"Activation|Onboarding Churn|Repeat Booking|Cancellation Rate","extracted_quote":string,"service_category":"Salon|Cleaning|Appliance Repair|Plumbing|Painting","journey_stage":"Discovery|Booking|Onboarding|Fulfillment|Post-Service","silent_churn":boolean}]}.',
    'Rules:',
    '- Separate one-off 1-star operational complaints from structural 90-day repeat booking friction.',
    '- If rating is 3 or 4 and text implies "good service but did not rebook / unlikely to repeat", set silent_churn=true and reflect repeat friction.',
    '- Severity is 1..5.',
    '- Keep quotes concise and grounded in input text.',
    'Records:',
    JSON.stringify(compact)
  ].join('\n');
}
async function callGemini({ apiKey, model, prompt }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, responseMimeType: 'application/json' } }) });
  if (!res.ok) { const txt = await res.text(); throw new Error(`Gemini API error ${res.status}: ${txt.slice(0, 300)}`); }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
  return JSON.parse(text);
}
export async function extractSignalsWithGemini(records = [], options = {}) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY || '';
  const model = options.model || 'gemini-2.5-flash';
  if (!apiKey) throw new Error('GEMINI_API_KEY is required for Gemini extraction.');
  const batchSize = Math.max(10, Number(options.batchSize || 40));
  const allItems = [];
  for (let i = 0; i < records.length; i += batchSize) {
    const slice = records.slice(i, i + batchSize);
    const prompt = buildPrompt(slice);
    const parsed = await callGemini({ apiKey, model, prompt });
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    allItems.push(...items.map((x) => ({ ...x, __offset: i })));
  }
  const signals = [];
  for (const item of allItems) {
    if (!item.is_relevant) continue;
    const rec = records[(item.__offset || 0) + Number(item.idx || 0)];
    if (!rec) continue;
    const severity = Math.max(1, Math.min(5, Number(item.severity_score || 3)));
    const channel = rec.source_channel || 'Internal Docs';
    const channelWeight = channel === 'YouTube' ? 1.1 : channel === 'Reddit' ? 1.15 : channel === 'App Store' || channel === 'Google Play' ? 1.2 : 1.3;
    signals.push({ signal_id: `sig_${rec.voc_id}`, voc_id: rec.voc_id, recurring_problem: cleanText(item.recurring_problem || 'Recurring issue'), blocked_jtbd: cleanText(item.blocked_jtbd || 'Get reliable home service outcome'), severity_score: severity, channel_weight: channelWeight, evidence_weight: Number((severity * channelWeight).toFixed(2)), target_metric: normalizeMetric(item.target_metric), extracted_quote: cleanText(item.extracted_quote || rec.raw_text).slice(0, 220), processed_at: new Date().toISOString(), service_category: normalizeCategory(item.service_category || rec.service_category), journey_stage: normalizeJourney(item.journey_stage || rec.journey_stage), silent_churn: Boolean(item.silent_churn), source_channel: channel });
  }
  return signals;
}
