import { ApifyClient } from 'apify-client';

function nowIso() {
  return new Date().toISOString();
}

function cleanText(v) {
  return String(v || '').replace(/\s+/g, ' ').trim();
}

function makeVocId(prefix, raw) {
  const base = Buffer.from(raw).toString('base64url').slice(0, 40);
  return `${prefix}_${base}`;
}

function hashAuthor(seed) {
  const s = String(seed || 'anonymous');
  let hash = 0;
  for (let i = 0; i < s.length; i += 1) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return `u_${hash.toString(36)}`;
}

export async function collectRedditRecords({ apifyToken, actorId = 'apify/reddit-scraper', maxItems = 50 } = {}) {
  const warnings = [];
  if (!apifyToken) {
    warnings.push('APIFY_TOKEN missing; Reddit skipped.');
    return { records: [], warnings };
  }
  const queries = ['"Urban Company" review', '"Urban Company" salon', '"Urban Company" AC repair', '"Urban Company" cleaning', '"Urban Company" stopped using', '"Urban Company" experience'];
  const subreddits = ['india', 'bangalore', 'hyderabad', 'mumbai', 'delhi', 'chennai', 'pune'];
  const client = new ApifyClient({ token: apifyToken });
  const input = { search: queries.join(' OR '), subreddit: subreddits, sort: 'new', maxPosts: Math.max(10, Number(maxItems) || 50) };
  let items = [];
  try {
    const run = await client.actor(actorId).call(input);
    const dataset = await client.dataset(run.defaultDatasetId).listItems();
    items = dataset.items || [];
  } catch (error) {
    warnings.push(`Reddit actor failed: ${error.message}`);
    return { records: [], warnings };
  }
  const records = [];
  for (const item of items) {
    const text = cleanText(item.body || item.selftext || item.text || item.title);
    if (!text || text.length < 20) continue;
    const url = item.url || item.permalink || '';
    const publishedAt = item.createdAt || item.created_utc ? new Date(item.createdAt || (Number(item.created_utc) * 1000)).toISOString() : nowIso();
    records.push({
      voc_id: makeVocId('rd', `${url}|${text}`),
      source_channel: 'Reddit',
      source_url: url || 'https://reddit.com',
      author_hash: hashAuthor(item.author || item.username || 'reddit_user'),
      published_at: publishedAt,
      ingested_at: nowIso(),
      raw_text: text,
      service_category: '',
      journey_stage: ''
    });
  }
  return { records, warnings };
}
