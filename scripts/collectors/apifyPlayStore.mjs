import { ApifyClient } from 'apify-client';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { const base = Buffer.from(raw).toString('base64url').slice(0, 40); return `${prefix}_${base}`; }
function hashAuthor(seed) { const s = String(seed || 'anonymous'); let hash = 0; for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0; return `u_${hash.toString(36)}`; }

export async function collectPlayStoreRecords({ apifyToken, actorId = 'masait/apify-google-play-reviews-scraper', appId = 'com.urbanclap.urbanclap', maxItems = 80 } = {}) {
  const warnings = [];
  if (!apifyToken) { warnings.push('APIFY_TOKEN missing; Google Play skipped.'); return { records: [], warnings }; }
  const client = new ApifyClient({ token: apifyToken });
  const input = { appId, country: 'in', lang: 'en', maxItems: Math.max(10, Number(maxItems) || 80) };
  let items = [];
  try {
    const run = await client.actor(actorId).call(input);
    const dataset = await client.dataset(run.defaultDatasetId).listItems();
    items = dataset.items || [];
  } catch (error) {
    warnings.push(`Play Store actor failed: ${error.message}`);
    return { records: [], warnings };
  }
  const records = [];
  for (const item of items) {
    const text = cleanText(item.text || item.content || item.reviewText);
    if (!text || text.length < 10) continue;
    const publishedAt = item.at || item.date || item.reviewDate || nowIso();
    const url = item.url || `https://play.google.com/store/apps/details?id=${appId}`;
    records.push({ voc_id: makeVocId('gp', `${url}|${text}`), source_channel: 'Google Play', source_url: url, author_hash: hashAuthor(item.userName || item.userId || 'gp_user'), published_at: new Date(publishedAt).toISOString(), ingested_at: nowIso(), raw_text: text, service_category: '', journey_stage: '', rating: Number(item.score || item.rating || 0) || null });
  }
  return { records, warnings };
}
