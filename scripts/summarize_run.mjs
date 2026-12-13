import fs from 'node:fs';

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function clip(value, max = 180) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

const status = readJson('public/source_status.json');
const sheet = readJson('public/sheet_status.json');
const snapshot = readJson('public/data/ost_snapshot.json');

const lines = ['## VoC sync summary', ''];

if (status) {
  lines.push(`- Counts: \`${JSON.stringify(status.counts || {})}\``);
  lines.push(`- Snapshot generated: ${status.generated_at || 'n/a'}`);
  for (const warning of status.warnings || []) lines.push(`- Warning: ${warning}`);
}

if (sheet) {
  const detail = sheet.error ? ` — ${sheet.error}` : sheet.skipped ? ' (skipped)' : '';
  lines.push(`- Sheets sync: ${sheet.ok ? 'OK' : 'FAILED'}${detail}`);
}

if (snapshot) {
  const raw = snapshot.raw_voc || [];
  const signals = snapshot.ai_signals || [];

  const byChannel = raw.reduce((acc, row) => {
    const key = row.source_channel || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const silentChurn = signals.filter((signal) => signal.silent_churn).length;
  const highSeverity = signals.filter((signal) => Number(signal.severity_score) >= 4).length;
  const byExtractor = signals.reduce((acc, signal) => {
    const key = signal.extraction_source || 'unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  lines.push(`- Raw records by source: \`${JSON.stringify(byChannel)}\``);
  lines.push(`- AI signals: ${signals.length} · high severity (4–5): ${highSeverity} · silent churn: ${silentChurn}`);
  lines.push(`- Extraction source: \`${JSON.stringify(byExtractor)}\``);

  const opportunities = snapshot.opportunity_matrix || [];
  lines.push('', '### Top opportunities (pipeline output)', '');
  if (!opportunities.length) {
    lines.push('_No opportunities generated._');
  } else {
    opportunities.slice(0, 5).forEach((opp, index) => {
      const channels = (opp.channels_present || []).join(', ') || 'n/a';
      lines.push(`${index + 1}. **${opp.opportunity_title}** — score ${opp.priority_rank_score}, metric ${opp.target_business_metric}, channels ${channels}, confidence ${opp.confidence_level}`);
      const quote = (opp.sample_quotes_json || [])[0];
      if (quote) lines.push(`   > "${clip(quote.quote)}" (${quote.channel || 'n/a'})`);
    });
  }

  lines.push('', '### AI evidence log (sample extractions)', '');
  if (!signals.length) {
    lines.push('_No signals extracted._');
  } else {
    signals.slice(0, 5).forEach((signal) => {
      lines.push(`- **[${signal.source_channel || 'n/a'}]** severity ${signal.severity_score}/5 · ${signal.journey_stage || 'n/a'} · ${signal.service_category || 'n/a'} · silent_churn=${signal.silent_churn} · via ${signal.extraction_source || 'unknown'}`);
      lines.push(`  > "${clip(signal.extracted_quote)}"`);
      lines.push(`  Problem: ${signal.recurring_problem} · JTBD: ${signal.blocked_jtbd} · Metric: ${signal.target_metric}`);
    });
  }

  const qa = snapshot.discovery_qa;
  if (qa?.answers?.length) {
    lines.push('', `### Discovery Q&A (${qa.source || 'gemini'} · ${qa.model || 'n/a'})`, '');
    qa.answers.forEach((answer, index) => {
      lines.push(`**Q${index + 1}. ${answer.question}**`);
      lines.push(`${clip(answer.answer, 320)}`);
      const quote = (answer.citations || [])[0];
      if (quote) lines.push(`> "${clip(quote, 200)}"`);
      lines.push('');
    });
  }
}

process.stdout.write(`${lines.join('\n')}\n`);
