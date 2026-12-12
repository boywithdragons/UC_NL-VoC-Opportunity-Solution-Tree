export type QaDataset = { sourceLabel: string; records: Array<Record<string, any>>; };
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
function summarize(texts: string[]) {
  if (!texts.length) return 'No direct evidence found in the currently loaded dataset.';
  const tags: string[] = [];
  const joined = texts.join(' ').toLowerCase();
  if (joined.includes('expect') || joined.includes('professional')) tags.push('punctuality and professionalism expectations');
  if (joined.includes('again') || joined.includes('rebook')) tags.push('repeat decisions depend on trust and prior outcome');
  return `${tags.join('; ') || 'Mixed service-quality themes appear.'} Example quotes: ${texts.slice(0,2).map(t=>`"${t.slice(0,120)}"`).join(' | ')}`;
}
export async function synthesizeDiscoveryAnswers(dataset: QaDataset) {
  const texts = (dataset.records || []).map((r) => String(r.raw_text || r.extracted_quote || '').trim()).filter(Boolean);
  const answers = QUESTIONS.map((q, idx) => ({
    id: `q${idx+1}`, question: q, answer: summarize(texts), citations: texts.slice(idx, idx+2).map((t)=>t.slice(0,160)),
    channelCounts: (dataset.records || []).reduce<Record<string, number>>((acc, r) => { const ch = String(r.source_channel || 'Unknown'); acc[ch]=(acc[ch]||0)+1; return acc; }, {})
  }));
  return { sourceLabel: dataset.sourceLabel, generatedAt: new Date().toISOString(), answers };
}
