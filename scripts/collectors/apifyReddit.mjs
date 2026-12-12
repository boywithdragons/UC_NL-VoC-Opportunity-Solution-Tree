import { ApifyClient } from 'apify-client';
function nowIso(){return new Date().toISOString();}
function cleanText(v){return String(v||'').replace(/\s+/g,' ').trim();}
function makeVocId(p,r){return `${p}_${Buffer.from(r).toString('base64url').slice(0,40)}`;}
function hashAuthor(s){let h=0;for(let i=0;i<String(s||'').length;i++)h=(h*31+s.charCodeAt(i))>>>0;return `u_${h.toString(36)}`;}
export async function collectRedditRecords({apifyToken,actorId='apify/reddit-scraper',maxItems=50}={}){
  const warnings=[]; if(!apifyToken){warnings.push('APIFY_TOKEN missing; Reddit skipped.');return{records:[],warnings};}
  const queries=['"Urban Company" review','"Urban Company" salon','"Urban Company" AC repair','"Urban Company" cleaning','"Urban Company" stopped using','"Urban Company" experience'];
  const subreddits=['india','bangalore','hyderabad','mumbai','delhi','chennai','pune'];
  const client=new ApifyClient({token:apifyToken}); const input={search:queries.join(' OR '),subreddit:subreddits,sort:'new',maxPosts:Math.max(10,Number(maxItems)||50)};
  let items=[]; try{const run=await client.actor(actorId).call(input); const ds=await client.dataset(run.defaultDatasetId).listItems(); items=ds.items||[];}catch(e){warnings.push(`Reddit actor failed: ${e.message}`);return{records:[],warnings};}
  const records=[]; for(const it of items){const text=cleanText(it.body||it.selftext||it.text||it.title); if(!text||text.length<20) continue; const url=it.url||it.permalink||''; const publishedAt=it.createdAt||it.created_utc?new Date(it.createdAt||(Number(it.created_utc)*1000)).toISOString():nowIso(); records.push({voc_id:makeVocId('rd',`${url}|${text}`),source_channel:'Reddit',source_url:url||'https://reddit.com',author_hash:hashAuthor(it.author||it.username||'reddit_user'),published_at:publishedAt,ingested_at:nowIso(),raw_text:text,service_category:'',journey_stage:''});}
  return {records,warnings};
}
