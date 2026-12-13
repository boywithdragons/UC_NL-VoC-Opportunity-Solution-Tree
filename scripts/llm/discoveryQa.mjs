import { callGemini } from './geminiExtractor.mjs';

export const DISCOVERY_QUESTIONS = [
  'What do customers expect once a booking is complete?',
  'How do they decide that a home service is needed, and when?',
  'Who or what do they turn to when they need the same kind of service again, or a different one?',
  'How do customers describe why they did or did not book again, in their own words?',
  'What do they do outside the app: local providers, neighbours, family, WhatsApp groups?',
  'What separates customers who return from customers who do not, in their own accounts?',
  'How do these patterns differ by service category, city, household type and how the customer first found Urban Company?',
  'What unmet needs emerge consistently across conversations?'
];

function clean(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function buildContext(matrix = [], signals = []) {
  const opportunities = matrix.slice(0, 10).map((opp, idx) => ({
    idx: idx + 1,
    title: opp.opportunity_title,
    jtbd: opp.blocked_jtbd,
    metric: opp.target_business_metric,
    channels: opp.channels_present,
    signal_count: opp.mention_volume,
    avg_severity: opp.avg_severity,
    confidence: opp.confidence_level,
    quotes: (opp.sample_quotes_json || []).slice(0, 3).map((quote) => clean(quote.quote).slice(0, 240))
  }));

  const journey = signals.reduce((acc, signal) => {
    const key = signal.journey_stage || 'Unspecified';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const categories = signals.reduce((acc, signal) => {
    const key = signal.service_category || 'Unspecified';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const silentChurn = signals.filter((signal) => signal.silent_churn).length;

  return { opportunities, journey, categories, silentChurn, signalCount: signals.length };
}

function buildPrompt(matrix, signals) {
  const context = buildContext(matrix, signals);
  return [
    'You are a product discovery lead at Urban Company (India home services).',
    'Answer the 8 discovery questions using ONLY the evidence context below.',
    'Return STRICT JSON: {"answers":[{"id":"q1","answer":"...","citations":["quote 1","quote 2"]}]} with exactly 8 items, q1..q8.',
    'Rules:',
    '- Each answer is 2-4 sentences, specific, and references opportunity themes and channel counts.',
    '- Always ground claims in the provided quotes; citations must be verbatim snippets from the context (max 200 chars).',
    '- If the dataset lacks an attribute (for example city or household type), say so explicitly and describe what proxy evidence exists.',
    '- Do not invent statistics or quotes.',
    `Questions: ${JSON.stringify(DISCOVERY_QUESTIONS)}`,
    `Evidence context: ${JSON.stringify(context)}`
  ].join('\n');
}

export async function buildDiscoveryQa({ apiKey, model, matrix = [], signals = [] } = {}) {
  const resolvedModel = model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const key = apiKey || process.env.GEMINI_API_KEY || '';
  if (!key) throw new Error('GEMINI_API_KEY is required for discovery Q&A');
  if (!matrix.length) throw new Error('No opportunities available for discovery Q&A');

  const parsed = await callGemini({ apiKey: key, model: resolvedModel, prompt: buildPrompt(matrix, signals) });
  const answers = Array.isArray(parsed?.answers) ? parsed.answers : [];
  if (!answers.length) throw new Error('Gemini returned no discovery answers');

  const byId = new Map(answers.map((answer) => [String(answer.id || '').toLowerCase(), answer]));
  return {
    generated_at: new Date().toISOString(),
    source: 'gemini',
    model: resolvedModel,
    signal_count: signals.length,
    answers: DISCOVERY_QUESTIONS.map((question, idx) => {
      const answer = byId.get(`q${idx + 1}`) || {};
      return {
        id: `q${idx + 1}`,
        question,
        answer: clean(answer.answer) || 'No grounded answer was produced for this question.',
        citations: (Array.isArray(answer.citations) ? answer.citations : []).map((quote) => clean(quote).slice(0, 200)).filter(Boolean).slice(0, 3)
      };
    })
  };
}
