import { ApifyClient } from 'apify-client';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { const base = Buffer.from(raw).toString('base64url').slice(0, 40); return `${prefix}_${base}`; }
function hashAuthor(seed) { const s = String(seed || 'anonymous'); let hash = 0; for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0; return `u_${hash.toString(36)}`; }

export async function collectAppStoreRecords({ apifyToken, actorId = 'apify/app-store-reviews-scraper', appId = 'id1032480595', country = 'in', maxItems = 80 } = {}) {
  const warnings = [];
  if (!apifyToken) { warnings.push('APIFY_TOKEN missing; App Store skipped.'); return { records: [], warnings }; }
  const client = new ApifyClient({ token: apifyToken });
  const input = { appId, country, maxItems: Math.max(10, Number(maxItems) || 80) };
  let items = [];
  try {
    const run = await client.actor(actorId).call(input);
    const dataset = await client.dataset(run.defaultDatasetId).listItems();
    items = dataset.items || [];
  } catch (error) {
    warnings.push(`App Store actor failed: ${error.message}`);
    return { records: [], warnings };
  }
  const records = [];
  for (const item of items) {
    const text = cleanText(item.review || item.text || item.body || item.title);
    if (!text || text.length < 10) continue;
    const publishedAt = item.date || item.updated || item.reviewedAt || nowIso();
    const url = item.url || `https://apps.apple.com/${country}/app/id${String(appId).replace('id','')}`;
    records.push({ voc_id: makeVocId('as', `${url}|${text}`), source_channel: 'App Store', source_url: url, author_hash: hashAuthor(item.userName || item.author || 'as_user'), published_at: new Date(publishedAt).toISOString(), ingested_at: nowIso(), raw_text: text, service_category: '', journey_stage: '', rating: Number(item.rating || item.score || 0) || null });
  }
  return { records, warnings };
}
