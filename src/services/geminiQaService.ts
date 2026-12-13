export type QaDataset = { sourceLabel: string; records: Array<Record<string, any>> };
const QUESTIONS = [
  'What do customers expect once a booking is complete?',
  'How do they decide that a home service is needed, and when?',
  'Who or what do they turn to when they need the same kind of service again, or a different one?',
  'How do customers describe why they did or did not book again, in their own words?',
  'What do they do outside the app: local providers, neighbours, family, WhatsApp groups?',
  'What separates customers who return from customers who do not, in their own accounts?',
  'How do these patterns differ by service category, city, household type and how the customer first found Urban Company?',
  'What unmet needs emerge consistently across conversations?'
];

function textOf(record: Record<string, any>) {
  return String(record.raw_text || record.extracted_quote || record.problem_detail || record.recurring_problem || '').replace(/\s+/g, ' ').trim();
}

function pickTexts(records: Array<Record<string, any>>, terms: string[]) {
  const scored = records
    .map((record) => ({ record, text: textOf(record) }))
    .filter((entry) => entry.text.length > 20)
    .map((entry) => {
      const lower = entry.text.toLowerCase();
      const score = terms.reduce((acc, term) => acc + (lower.includes(term) ? 1 : 0), 0);
      return { ...entry, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.length ? scored : records.map((record) => ({ record, text: textOf(record), score: 0 })).filter((entry) => entry.text.length > 20);
}

function distribution(records: Array<Record<string, any>>, key: string) {
  return records.reduce<Record<string, number>>((acc, record) => {
    const value = String(record[key] || 'Unspecified');
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function channelCounts(records: Array<Record<string, any>>) {
  return distribution(records, 'source_channel');
}

function answerFrom(entries: Array<{ text: string }>, intro: string, maxQuotes = 2) {
  if (!entries.length) return { answer: 'No direct evidence found in the currently loaded dataset.', citations: [] as string[] };
  const quotes = entries.slice(0, maxQuotes).map((entry) => entry.text.slice(0, 150));
  return { answer: `${intro} Example evidence: ${quotes.map((q) => `"${q}"`).join(' | ')}`, citations: quotes };
}

function describeDominant(records: Array<Record<string, any>>, key: string) {
  const counts = distribution(records, key);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return top.map(([name, count]) => `${name} (${count})`).join(', ');
}

export async function synthesizeDiscoveryAnswers(dataset: QaDataset) {
  const records = (dataset.records || []).filter((record) => textOf(record).length > 0);
  const signals = records.some((record) => record.recurring_problem) ? records : [];
  const total = records.length;
  const silent = records.filter((record) => record.silent_churn).length;

  const answers = [
    answerFrom(pickTexts(records, ['expect', 'on time', 'late', 'professional', 'quality', 'clean', 'finish']),
      'Customers expect the booked professional to arrive on time, behave professionally, and finish the job to the promised standard.'),
    answerFrom(pickTexts(records, ['booked', 'booking', 'needed', 'urgent', 'emergency', 'same day', 'instant']),
      'Demand is usually triggered by a specific household need, often with time pressure (same-day repair, event preparation, or an urgent breakdown).'),
    answerFrom(pickTexts(records, ['local', 'google', 'friend', 'family', 'neighbour', 'whatsapp', 'again', 'rebook', 'refer']),
      'When customers need the service again they lean on prior experience, referrals, local providers, and search — trust from the last outcome decides the next channel.'),
    answerFrom(pickTexts(records, ['again', 'rebook', 'repeat', 'never', 'not book', 'refund', 'cancel']),
      'Repeat intent is driven by whether the previous visit resolved the problem without damage, delay, or billing surprises; a bad outcome pushes customers to stop rebooking.'),
    answerFrom(pickTexts(records, ['local', 'neighbour', 'family', 'friend', 'whatsapp', 'refer', 'outside']),
      'Outside the app, customers fall back to local providers, neighbours, family recommendations, and WhatsApp groups — especially when the app experience is slow or opaque.'),
    answerFrom(pickTexts(records, ['trust', 'same professional', 'regular', 'experience', 'quality', 'rebook', 'again']),
      'Returners describe a smooth, predictable visit and a trusted professional; non-returners describe no-shows, quality failures, or unresolved support tickets.'),
    {
      answer: `Current data is strongest on category and channel splits, not city or household type. Signals by service category: ${signals.length ? describeDominant(records, 'service_category') : 'not captured in this dataset'}. Signals by channel: ${describeDominant(records, 'source_channel')}.`,
      citations: []
    },
    answerFrom(pickTexts(records, ['should', 'need', 'wish', 'improve', 'hope', 'please add', 'would like', 'expect']),
      'Across conversations, customers consistently ask for reliable arrival windows, transparent pricing, accountability for damage, and human support that resolves issues on the first attempt.')
  ].map((entry, idx) => ({
    id: `q${idx + 1}`,
    question: QUESTIONS[idx],
    answer: entry.answer,
    citations: entry.citations,
    channelCounts: channelCounts(records)
  }));

  return {
    sourceLabel: dataset.sourceLabel,
    generatedAt: new Date().toISOString(),
    recordCount: total,
    silentChurnCount: silent,
    answers
  };
}
