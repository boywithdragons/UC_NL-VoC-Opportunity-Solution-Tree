import { ApifyClient } from 'apify-client';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { return `${prefix}_${Buffer.from(String(raw)).toString('base64url').slice(0, 40)}`; }
function hashAuthor(s) { let h = 0; for (let i = 0; i < String(s || '').length; i++) h = (h * 31 + String(s).charCodeAt(i)) >>> 0; return `u_${h.toString(36)}`; }
function safeIso(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? nowIso() : d.toISOString(); }

const DEFAULT_APP_ID = '1032480595';

function mapActorItem(it, country, appId) {
  const text = cleanText(`${it.title || ''}. ${it.review || it.text || it.body || it.content || ''}`);
  if (!text || text.length < 10) return null;
  const publishedAt = safeIso(it.updatedAt || it.date || it.reviewedAt || it.updated || it.createdAt);
  const url = it.url || it.reviewUrl || `https://apps.apple.com/${country}/app/id${String(appId).replace('id', '')}`;
  return {
    voc_id: makeVocId('as', `${it.id || url}|${text}`),
    source_channel: 'App Store',
    source_url: url,
    author_hash: hashAuthor(it.userName || it.author || it.authorName || 'as_user'),
    published_at: publishedAt,
    ingested_at: nowIso(),
    raw_text: text,
    service_category: '',
    journey_stage: '',
    rating: Number(it.rating || it.score || it['im:rating'] || 0) || null
  };
}

async function fetchAppleRss({ appId, country, maxItems }) {
  const records = [];
  const pages = 10;
  for (let page = 1; page <= pages && records.length < maxItems; page++) {
    const url = `https://itunes.apple.com/${country}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
    let feed;
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'voc-ost-engine/2.0' } });
      if (!res.ok) break;
      feed = await res.json();
    } catch {
      break;
    }
    let entries = feed?.feed?.entry || [];
    if (!Array.isArray(entries)) entries = [entries];
    for (const entry of entries) {
      const rating = entry?.['im:rating']?.label;
      if (!rating) continue;
      const text = cleanText(`${entry.title?.label || ''}. ${entry.content?.label || ''}`);
      if (text.length < 10) continue;
      const record = mapActorItem({
        id: entry.id?.label,
        title: '',
        text,
        date: entry.updated?.label,
        url: entry.author?.uri?.label,
        author: entry.author?.name?.label,
        rating
      }, country, appId);
      if (record) records.push(record);
    }
  }
  return records.slice(0, maxItems);
}

export async function collectAppStoreRecords({ apifyToken, actorId = 'apify/app-store-reviews-scraper', appId = DEFAULT_APP_ID, country = 'in', maxItems = 80 } = {}) {
  const warnings = [];
  const limit = Math.max(10, Number(maxItems) || 80);
  const numericAppId = String(appId).replace(/^id/, '');
  const candidates = [
    { apps: [numericAppId], country, maxItems: limit, sort: 'recent' },
    { apps: [{ id: numericAppId }], country, maxItems: limit, sort: 'recent' },
    { appIds: [numericAppId], country, maxItems: limit, sort: 'recent' },
    { appId: numericAppId, country, maxItems: limit }
  ];

  if (apifyToken) {
    const client = new ApifyClient({ token: apifyToken });
    for (const input of candidates) {
      try {
        const run = await client.actor(actorId).call(input);
        const ds = await client.dataset(run.defaultDatasetId).listItems();
        const items = ds.items || [];
        if (!items.length) {
          warnings.push(`App Store actor returned 0 items for input keys [${Object.keys(input).join(', ')}].`);
          continue;
        }
        const records = items.map((item) => mapActorItem(item, country, numericAppId)).filter(Boolean);
        if (records.length) return { records, warnings };
        warnings.push('App Store actor items had no usable review text; trying fallback.');
      } catch (error) {
        warnings.push(`App Store actor input [${Object.keys(input).join(', ')}] failed: ${error.message}`);
      }
    }
  } else {
    warnings.push('APIFY_TOKEN missing; App Store actor skipped.');
  }

  try {
    const records = await fetchAppleRss({ appId: numericAppId, country, maxItems: limit });
    if (records.length) {
      warnings.push(`App Store: using public Apple RSS fallback (${records.length} reviews).`);
      return { records, warnings };
    }
    warnings.push('App Store: Apple RSS fallback returned no reviews.');
  } catch (error) {
    warnings.push(`App Store: Apple RSS fallback failed: ${error.message}`);
  }

  return { records: [], warnings };
}
