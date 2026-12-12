import { ApifyClient } from 'apify-client';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { const base = Buffer.from(raw).toString('base64url').slice(0, 40); return `${prefix}_${base}`; }
function hashAuthor(seed) { const s = String(seed || 'anonymous'); let hash = 0; for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0; return `u_${hash.toString(36)}`; }

export async function collectYoutubeRecords({ apifyToken, actorId = 'streamers/youtube-comments-scraper', videoUrls = [], maxItems = 60 } = {}) {
  const warnings = [];
  if (!apifyToken) { warnings.push('APIFY_TOKEN missing; YouTube skipped.'); return { records: [], warnings }; }
  const urls = Array.isArray(videoUrls) ? videoUrls.filter(Boolean) : [];
  if (!urls.length) { warnings.push('No YOUTUBE_VIDEO_URLS provided; YouTube skipped.'); return { records: [], warnings }; }
  const client = new ApifyClient({ token: apifyToken });
  const input = { startUrls: urls.map((u) => ({ url: u })), maxComments: Math.max(10, Number(maxItems) || 60) };
  let items = [];
  try {
    const run = await client.actor(actorId).call(input);
    const dataset = await client.dataset(run.defaultDatasetId).listItems();
    items = dataset.items || [];
  } catch (error) {
    warnings.push(`YouTube actor failed: ${error.message}`);
    return { records: [], warnings };
  }
  const records = [];
  for (const item of items) {
    const text = cleanText(item.text || item.comment || item.content);
    if (!text || text.length < 10) continue;
    const publishedAt = item.publishedTime || item.publishedAt || item.date || nowIso();
    const url = item.url || urls[0] || 'https://youtube.com';
    records.push({ voc_id: makeVocId('yt', `${url}|${text}`), source_channel: 'YouTube', source_url: url, author_hash: hashAuthor(item.author || item.authorName || 'yt_user'), published_at: new Date(publishedAt).toString() === 'Invalid Date' ? nowIso() : new Date(publishedAt).toISOString(), ingested_at: nowIso(), raw_text: text, service_category: '', journey_stage: '' });
  }
  return { records, warnings };
}
