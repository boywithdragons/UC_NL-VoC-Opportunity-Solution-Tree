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
  [/no.?show|never showed|didn.?t show|did not show|never came|didn.?t come|didn.?t turn up|not turned up|not arrived|fake status|ghost/, 'Professional no-shows and fake status updates'],
  [/cancel|refund|reschedul/, 'Cancellation, refund, and rescheduling friction'],
  [/price|pricing|charge|expensive|cost|billing|overcharg|hidden fee|extra money/, 'Pricing opacity and unexpected charges'],
  [/support|bot|complaint|resolve|response|chat|helpline|ticket/, 'Unresponsive support and unresolved complaints'],
  [/damage|broke|broken|theft|stole|tore|scratch|tod ke|saman/, 'Property damage and lack of accountability'],
  [/safety|trust|privacy|security|harass|misbehav|behaviour|behavior|safe/, 'Trust, safety, and privacy concerns at home'],
  [/rebook|repeat|again|continuity|same professional|regular/, 'Rebooking friction and no trusted professional continuity'],
  [/availab|coverage|city|area|locat|operate|mangalore|tier.?2|not available/, 'Service availability and coverage gaps'],
  [/\bapp\b|\bapps\b|payment|booking flow|\bui\b|login|otp|coupon|wallet|checkout/, 'App, payment, and booking flow friction'],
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
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 8192 }
  });
  const delays = [5000, 15000, 30000];
  let lastError;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    let res;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90000);
    try {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: controller.signal });
    } catch (error) {
      lastError = error.name === 'AbortError' ? new Error(`Gemini request timed out after 90s (model ${model})`) : error;
    } finally {
      clearTimeout(timer);
    }
    if (res) {
      if (res.ok) {
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
        const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
        try {
          return JSON.parse(cleaned);
        } catch (error) {
          lastError = new Error(`Gemini returned invalid JSON (model ${model}): ${error.message}`);
        }
      } else {
        const text = (await res.text()).slice(0, 400);
        lastError = new Error(`Gemini API error ${res.status} (model ${model}): ${text}`);
        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable) throw lastError;
      }
    }
    if (attempt < delays.length) await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
  }
  throw lastError;
}

const HEURISTIC_META = {
  'Arrival delays and scheduling failures': { jtbd: 'Get the professional to arrive at the promised slot', metric: 'Repeat Booking', severity: 4 },
  'Professional no-shows and fake status updates': { jtbd: 'Have the booked professional actually arrive and complete the service', metric: 'Cancellation Rate', severity: 5 },
  'Inconsistent service quality and untrained professionals': { jtbd: 'Receive a consistently high-quality service outcome', metric: 'Repeat Booking', severity: 4 },
  'Pricing opacity and unexpected charges': { jtbd: 'Understand and trust the final service price', metric: 'Activation', severity: 4 },
  'Cancellation, refund, and rescheduling friction': { jtbd: 'Cancel or reschedule without penalties or friction', metric: 'Cancellation Rate', severity: 4 },
  'Unresponsive support and unresolved complaints': { jtbd: 'Get complaints resolved quickly by support', metric: 'Repeat Booking', severity: 4 },
  'Property damage and lack of accountability': { jtbd: 'Trust that property is safe and damage is compensated', metric: 'Repeat Booking', severity: 5 },
  'Trust, safety, and privacy concerns at home': { jtbd: 'Feel safe and comfortable with a professional at home', metric: 'Repeat Booking', severity: 5 },
  'Rebooking friction and no trusted professional continuity': { jtbd: 'Rebook a trusted professional with low effort', metric: 'Repeat Booking', severity: 3 },
  'Service availability and coverage gaps': { jtbd: 'Access the service in the desired location and time', metric: 'Activation', severity: 3 },
  'App, payment, and booking flow friction': { jtbd: 'Complete booking and payment without app friction', metric: 'Onboarding Churn', severity: 3 },
  'Subscription and value mismatch': { jtbd: 'Get clear value from subscription or membership plans', metric: 'Repeat Booking', severity: 3 },
  'Booking denial and eligibility friction': { jtbd: 'Book a service without being denied unexpectedly', metric: 'Activation', severity: 4 },
  'Other service experience friction': { jtbd: 'Complete the service reliably with clear expectations', metric: 'Repeat Booking', severity: 3 }
};

function heuristicSignal(rec, model) {
  const channel = rec.source_channel || 'Internal Docs';
  const channelWeight = channel === 'YouTube' ? 1.1 : channel === 'Reddit' ? 1.15 : channel === 'App Store' || channel === 'Google Play' ? 1.2 : 1.3;
  const theme = normalizeTheme('', '', rec.raw_text);
  const meta = HEURISTIC_META[theme] || HEURISTIC_META['Other service experience friction'];
  return {
    signal_id: `sig_${rec.voc_id}`,
    voc_id: rec.voc_id,
    recurring_problem: theme,
    problem_detail: '',
    blocked_jtbd: meta.jtbd,
    severity_score: meta.severity,
    channel_weight: channelWeight,
    evidence_weight: Number((meta.severity * channelWeight).toFixed(2)),
    target_metric: meta.metric,
    extracted_quote: cleanText(rec.raw_text).slice(0, 220),
    processed_at: new Date().toISOString(),
    service_category: normalizeCategory(rec.service_category),
    journey_stage: normalizeJourney(rec.journey_stage),
    silent_churn: false,
    source_channel: channel,
    extraction_source: 'fallback',
    extraction_model: model
  };
}

export const GEMINI_FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash'];

export async function extractSignalsWithGemini(records = [], options = {}) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY || '';
  const model = options.model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  if (!apiKey) throw new Error('GEMINI_API_KEY is required');
  const models = [...new Set([model, ...GEMINI_FALLBACK_MODELS])];
  const batchSize = Math.max(10, Number(options.batchSize || 30));
  const budgetMs = Math.max(60000, Number(options.budgetMs || 8 * 60 * 1000));
  const deadline = Date.now() + budgetMs;
  const allItems = [];
  const degradedBatches = [];
  const modelsUsed = [];
  for (let i = 0; i < records.length; i += batchSize) {
    const slice = records.slice(i, i + batchSize);
    let parsed = null;
    const errors = [];
    if (Date.now() < deadline) {
      for (const candidate of models) {
        try {
          parsed = await callGemini({ apiKey, model: candidate, prompt: buildPrompt(slice) });
          if (!modelsUsed.includes(candidate)) modelsUsed.push(candidate);
          break;
        } catch (error) {
          errors.push(`${candidate}: ${error.message}`);
          if (Date.now() >= deadline) break;
        }
      }
    }
    if (parsed) {
      const items = Array.isArray(parsed.items) ? parsed.items : [];
      allItems.push(...items.map((x) => ({ ...x, __offset: i, __model: modelsUsed[modelsUsed.length - 1] || model })));
    } else {
      degradedBatches.push(errors[0] || 'Gemini time budget exhausted');
      allItems.push(...slice.map((rec, idx) => ({ __offset: i, idx, __heuristic: true, __rec: rec, __model: model })));
    }
  }

  const signals = [];
  for (const item of allItems) {
    if (item.is_relevant === false) continue;
    if (item.__heuristic && item.__rec) {
      signals.push(heuristicSignal(item.__rec, item.__model || model));
      continue;
    }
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
      extraction_model: item.__model || model
    });
  }
  signals.degradedBatches = degradedBatches;
  return signals;
}

export { PROBLEM_THEMES, normalizeTheme, callGemini };
