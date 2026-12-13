import { ApifyClient } from 'apify-client';
import gplay from 'google-play-scraper';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { return `${prefix}_${Buffer.from(String(raw)).toString('base64url').slice(0, 40)}`; }
function hashAuthor(s) { let h = 0; for (let i = 0; i < String(s || '').length; i++) h = (h * 31 + String(s).charCodeAt(i)) >>> 0; return `u_${h.toString(36)}`; }
function safeIso(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? nowIso() : d.toISOString(); }

const DEFAULT_APP_ID = 'com.urbanclap.urbanclap';

function mapItem(it, appId) {
  const text = cleanText(it.text || it.content || it.reviewText || it.review || it.body);
  if (!text || text.length < 10) return null;
  const publishedAt = safeIso(it.at || it.date || it.reviewDate || it.updatedAt || it.submittedAt);
  return {
    voc_id: makeVocId('gp', `${it.id || it.reviewId || ''}|${text}`),
    source_channel: 'Google Play',
    source_url: it.url || it.reviewUrl || `https://play.google.com/store/apps/details?id=${appId}`,
    author_hash: hashAuthor(it.userName || it.userId || it.author || 'gp_user'),
    published_at: publishedAt,
    ingested_at: nowIso(),
    raw_text: text,
    service_category: '',
    journey_stage: '',
    rating: Number(it.score || it.rating || 0) || null
  };
}

async function fetchPlayStoreLibrary({ appId, country, maxItems }) {
  const result = await gplay.reviews({
    appId,
    lang: 'en',
    country,
    sort: gplay.sort.NEWEST,
    num: maxItems
  });
  return (result.data || []).map((item) => mapItem(item, appId)).filter(Boolean);
}

export async function collectPlayStoreRecords({ apifyToken, actorId = 'masait/apify-google-play-reviews-scraper', appId = DEFAULT_APP_ID, country = 'in', maxItems = 80 } = {}) {
  const warnings = [];
  const actorNotes = [];
  const limit = Math.max(10, Number(maxItems) || 80);
  const candidates = [
    { appIds: [appId], country, lang: 'en', maxItems: limit, sort: 'newest' },
    { appId, country, lang: 'en', maxItems: limit },
    { apps: [appId], country, lang: 'en', maxItems: limit }
  ];

  if (apifyToken) {
    const client = new ApifyClient({ token: apifyToken });
    for (const input of candidates) {
      try {
        const run = await client.actor(actorId).call(input, { waitSecs: 240, timeoutSecs: 60, log: null });
        const ds = await client.dataset(run.defaultDatasetId).listItems();
        const items = ds.items || [];
        if (!items.length) {
          actorNotes.push(`actor returned 0 items for input keys [${Object.keys(input).join(', ')}]`);
          continue;
        }
        const records = items.slice(0, limit).map((item) => mapItem(item, appId)).filter(Boolean);
        if (records.length) return { records, warnings };
        actorNotes.push('actor items had no usable review text');
      } catch (error) {
        actorNotes.push(`input [${Object.keys(input).join(', ')}] failed: ${error.message}`);
      }
    }
  } else {
    actorNotes.push('APIFY_TOKEN missing');
  }

  try {
    const records = await fetchPlayStoreLibrary({ appId, country, maxItems: limit });
    if (records.length) {
      warnings.push(`Google Play: Apify actor unavailable (${actorNotes[0] || 'no usable items'}); using google-play-scraper fallback (${records.length} reviews).`);
      return { records, warnings };
    }
    warnings.push('Google Play: library fallback returned no reviews.');
  } catch (error) {
    warnings.push(`Google Play: library fallback failed: ${error.message}`);
  }

  warnings.push(...actorNotes.map((note) => `Google Play actor: ${note}`));
  return { records: [], warnings };
}
