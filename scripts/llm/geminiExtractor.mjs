function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }

const PROBLEM_THEMES = [
  'Arrival delays and scheduling failures',
  'Professional no-shows and fake status updates',
  'Inconsistent service quality and untrained professionals',
  'Pricing opacity and unexpected charges',
  'Cancellation, refund, and rescheduling friction',
  'Unresponsive support and unresolved complaints',
  'Property damage and lack of accountability',
  'Trust, safety, and privacy concerns at home',
  'Rebooking friction and no trusted professional continuity',
  'Service availability and coverage gaps',
  'App, payment, and booking flow friction',
  'Subscription and value mismatch',
  'Booking denial and eligibility friction'
];

const THEME_RULES = [
  [/no.?show|not show|never showed|didn.?t show|fake status|ghost|not turned up|not arrived/, 'Professional no-shows and fake status updates'],
  [/cancel|refund|reschedul/, 'Cancellation, refund, and rescheduling friction'],
  [/price|pricing|charge|expensive|cost|billing|overcharg|hidden fee|extra money/, 'Pricing opacity and unexpected charges'],
  [/support|bot|complaint|resolve|response|chat|helpline|ticket/, 'Unresponsive support and unresolved complaints'],
  [/damage|broke|broken|theft|stole|tore|scratch|tod ke|saman/, 'Property damage and lack of accountability'],
  [/safety|trust|privacy|security|harass|misbehav|behaviour|behavior|safe/, 'Trust, safety, and privacy concerns at home'],
  [/rebook|repeat|again|continuity|same professional|regular/, 'Rebooking friction and no trusted professional continuity'],
  [/availab|coverage|city|area|locat|operate|mangalore|tier.?2|not available/, 'Service availability and coverage gaps'],
  [/app|payment|booking flow|ui|login|otp|coupon|wallet|checkout/, 'App, payment, and booking flow friction'],
  [/subscription|instahelp|insta help|plus|membership|plan/, 'Subscription and value mismatch'],
  [/denied|denial|eligible|eligibility|refus|reject/, 'Booking denial and eligibility friction'],
  [/late|delay|arriv|slot|time|wait|punctual|reschedul/, 'Arrival delays and scheduling failures'],
  [/quality|untrain|clean|bad service|poor service|workmanship|incomplete|half|superficial/, 'Inconsistent service quality and untrained professionals']
];

function normalizeCategory(raw) { const s = cleanText(raw).toLowerCase(); if (!s) return 'Cleaning'; if (s.includes('salon')) return 'Salon'; if (s.includes('clean')) return 'Cleaning'; if (s.includes('appliance') || s.includes('ac ') || s.includes('repair')) return 'Appliance Repair'; if (s.includes('plumb')) return 'Plumbing'; if (s.includes('paint')) return 'Painting'; return 'Cleaning'; }
function normalizeJourney(raw) { const s = cleanText(raw).toLowerCase(); if (!s) return 'Fulfillment'; if (s.includes('discover')) return 'Discovery'; if (s.includes('book')) return 'Booking'; if (s.includes('onboard')) return 'Onboarding'; if (s.includes('post')) return 'Post-Service'; return 'Fulfillment'; }
function normalizeMetric(raw) { const s = cleanText(raw).toLowerCase(); if (s.includes('activation')) return 'Activation'; if (s.includes('onboarding')) return 'Onboarding Churn'; if (s.includes('cancel')) return 'Cancellation Rate'; return 'Repeat Booking'; }

function normalizeTheme(raw, detail = '', fallbackText = '') {
  const candidate = cleanText(raw);
  const exact = PROBLEM_THEMES.find((theme) => theme.toLowerCase() === candidate.toLowerCase());
  if (exact) return exact;
  const haystack = `${candidate} ${detail} ${fallbackText}`.toLowerCase();
  for (const [pattern, theme] of THEME_RULES) if (pattern.test(haystack)) return theme;
  return 'Other service experience friction';
}

function buildPrompt(records) {
  const compact = records.slice(0, 120).map((r, idx) => ({ idx, source_channel: r.source_channel || '', rating: r.rating ?? null, raw_text: cleanText(r.raw_text).slice(0, 500) }));
  const themeList = PROBLEM_THEMES.map((theme) => `"${theme}"`).join(' | ');
  return [
    'You are a product discovery analyst for Urban Company (home services in India).',
    'Extract structured voice-of-customer signals from each record.',
    'Return STRICT JSON only: {"items":[{"idx":number,"is_relevant":boolean,"problem_theme":string,"recurring_problem":string,"blocked_jtbd":string,"severity_score":number,"target_metric":"Activation|Onboarding Churn|Repeat Booking|Cancellation Rate","extracted_quote":string,"service_category":"Salon|Cleaning|Appliance Repair|Plumbing|Painting","journey_stage":"Discovery|Booking|Onboarding|Fulfillment|Post-Service","silent_churn":boolean}]}.',
    `"problem_theme" MUST be exactly one of: ${themeList}.`,
    '"recurring_problem" is the specific issue in this record (one sentence).',
    'Rules: is_relevant=false for spam, pure praise, or unrelated content. Classify every genuine complaint.',
    'If rating is 3-4 and the customer implies they will not rebook, silent_churn=true.',
    'severity_score is 1-5 (5 = severe trust, safety, or money loss).',
    'extracted_quote must be copied from the record text, max 200 chars.',
    'Records:',
    JSON.stringify(compact)
  ].join('\n');
}

async function callGemini({ apiKey, model, prompt }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 8192 }
    })
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 400);
    throw new Error(`Gemini API error ${res.status} (model ${model}): ${body}`);
  }
  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  return JSON.parse(cleaned);
}

export async function extractSignalsWithGemini(records = [], options = {}) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY || '';
  const model = options.model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  if (!apiKey) throw new Error('GEMINI_API_KEY is required');
  const batchSize = Math.max(10, Number(options.batchSize || 30));
  const allItems = [];
  for (let i = 0; i < records.length; i += batchSize) {
    const slice = records.slice(i, i + batchSize);
    const parsed = await callGemini({ apiKey, model, prompt: buildPrompt(slice) });
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    allItems.push(...items.map((x) => ({ ...x, __offset: i })));
  }

  const signals = [];
  for (const item of allItems) {
    if (item.is_relevant === false) continue;
    const rec = records[(item.__offset || 0) + Number(item.idx || 0)];
    if (!rec) continue;
    const severity = Math.max(1, Math.min(5, Number(item.severity_score || 3)));
    const channel = rec.source_channel || 'Internal Docs';
    const channelWeight = channel === 'YouTube' ? 1.1 : channel === 'Reddit' ? 1.15 : channel === 'App Store' || channel === 'Google Play' ? 1.2 : 1.3;
    const detail = cleanText(item.recurring_problem || '');
    const theme = normalizeTheme(item.problem_theme, detail, rec.raw_text);
    signals.push({
      signal_id: `sig_${rec.voc_id}`,
      voc_id: rec.voc_id,
      recurring_problem: theme,
      problem_detail: detail && detail !== theme ? detail : '',
      blocked_jtbd: cleanText(item.blocked_jtbd || 'Get reliable home service outcome'),
      severity_score: severity,
      channel_weight: channelWeight,
      evidence_weight: Number((severity * channelWeight).toFixed(2)),
      target_metric: normalizeMetric(item.target_metric),
      extracted_quote: cleanText(item.extracted_quote || rec.raw_text).slice(0, 220),
      processed_at: new Date().toISOString(),
      service_category: normalizeCategory(item.service_category || rec.service_category),
      journey_stage: normalizeJourney(item.journey_stage || rec.journey_stage),
      silent_churn: Boolean(item.silent_churn),
      source_channel: channel,
      extraction_source: 'gemini',
      extraction_model: model
    });
  }
  return signals;
}

export { PROBLEM_THEMES };
