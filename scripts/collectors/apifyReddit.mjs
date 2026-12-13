import { ApifyClient } from 'apify-client';

function nowIso() { return new Date().toISOString(); }
function cleanText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function makeVocId(prefix, raw) { return `${prefix}_${Buffer.from(String(raw)).toString('base64url').slice(0, 40)}`; }
function hashAuthor(s) { let h = 0; for (let i = 0; i < String(s || '').length; i++) h = (h * 31 + String(s).charCodeAt(i)) >>> 0; return `u_${h.toString(36)}`; }
function safeIso(value) { const d = new Date(value); return Number.isNaN(d.getTime()) ? nowIso() : d.toISOString(); }

function mapItem(it) {
  const text = cleanText([it.title, it.body || it.selftext || it.text].filter(Boolean).join('. '));
  if (!text || text.length < 20) return null;
  const permalink = it.permalink ? `https://www.reddit.com${it.permalink}` : '';
  const url = it.url || it.link || permalink || 'https://reddit.com';
  const created = it.createdAt || it.created_utc || it.created;
  const publishedAt = safeIso(typeof created === 'number' && created < 1e12 ? created * 1000 : created);
  return {
    voc_id: makeVocId('rd', `${url}|${text}`),
    source_channel: 'Reddit',
    source_url: url,
    author_hash: hashAuthor(it.author || it.username || 'reddit_user'),
    published_at: publishedAt,
    ingested_at: nowIso(),
    raw_text: text,
    service_category: '',
    journey_stage: ''
  };
}

export async function collectRedditRecords({ apifyToken, actorId = 'apify/reddit-scraper', maxItems = 50 } = {}) {
  const warnings = [];
  if (!apifyToken) {
    warnings.push('APIFY_TOKEN missing; Reddit skipped.');
    return { records: [], warnings };
  }

  const limit = Math.max(10, Number(maxItems) || 50);
  const queries = ['"Urban Company" review', '"Urban Company" salon', '"Urban Company" AC repair', '"Urban Company" cleaning', '"Urban Company" stopped using', '"Urban Company" experience'];
  const subreddits = ['india', 'bangalore', 'hyderabad', 'mumbai', 'delhi', 'chennai', 'pune'];

  const candidates = [
    { search: queries.join(' OR '), subreddit: subreddits, sort: 'new', maxPosts: limit },
    { searches: ['Urban Company review', 'Urban Company experience'], maxItems: limit, sort: 'new' },
    { searches: [{ query: 'Urban Company', sort: 'new' }], maxItems: limit },
    { startUrls: [{ url: 'https://www.reddit.com/search/?q=%22Urban%20Company%22&sort=new' }], maxItems: limit }
  ];

  const client = new ApifyClient({ token: apifyToken });
  for (const input of candidates) {
    try {
      const run = await client.actor(actorId).call(input, { waitSecs: 240, timeoutSecs: 60, log: null });
      const ds = await client.dataset(run.defaultDatasetId).listItems();
      const items = ds.items || [];
      if (!items.length) {
        warnings.push(`Reddit actor returned 0 items for input keys [${Object.keys(input).join(', ')}].`);
        continue;
      }
      const records = items.map(mapItem).filter(Boolean);
      if (records.length) return { records, warnings };
      warnings.push('Reddit actor items had no usable text; trying next input shape.');
    } catch (error) {
      warnings.push(`Reddit actor input [${Object.keys(input).join(', ')}] failed: ${error.message}`);
    }
  }

  return { records: [], warnings };
}
