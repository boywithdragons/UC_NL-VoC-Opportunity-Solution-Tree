import { ApifyClient } from 'apify-client';
function nowIso(){return new Date().toISOString();} function cleanText(v){return String(v||'').replace(/\s+/g,' ').trim();} function makeVocId(p,r){return `${p}_${Buffer.from(r).toString('base64url').slice(0,40)}`;} function hashAuthor(s){let h=0;for(let i=0;i<String(s||'').length;i++)h=(h*31+s.charCodeAt(i))>>>0;return `u_${h.toString(36)}`;}
export async function collectYoutubeRecords({apifyToken,actorId='streamers/youtube-comments-scraper',videoUrls=[],maxItems=60}={}){
  const warnings=[]; if(!apifyToken){warnings.push('APIFY_TOKEN missing; YouTube skipped.');return{records:[],warnings};}
  const urls=Array.isArray(videoUrls)?videoUrls.filter(Boolean):[]; if(!urls.length){warnings.push('No YOUTUBE_VIDEO_URLS provided; YouTube skipped.');return{records:[],warnings};}
  const client=new ApifyClient({token:apifyToken}); const input={startUrls:urls.map((u)=>({url:u})),maxComments:Math.max(10,Number(maxItems)||60)};
  let items=[]; try{const run=await client.actor(actorId).call(input, { waitSecs: 240, timeoutSecs: 60, log: null }); const ds=await client.dataset(run.defaultDatasetId).listItems(); items=ds.items||[];}catch(e){warnings.push(`YouTube actor failed: ${e.message}`);return{records:[],warnings};}
  const records=[]; for(const it of items){const text=cleanText(it.text||it.comment||it.content); if(!text||text.length<10) continue; const publishedAt=it.publishedTime||it.publishedAt||it.date||nowIso(); const url=it.url||urls[0]||'https://youtube.com'; records.push({voc_id:makeVocId('yt',`${url}|${text}`),source_channel:'YouTube',source_url:url,author_hash:hashAuthor(it.author||it.authorName||'yt_user'),published_at:new Date(publishedAt).toString()==='Invalid Date'?nowIso():new Date(publishedAt).toISOString(),ingested_at:nowIso(),raw_text:text,service_category:'',journey_stage:''});}
  return {records,warnings};
}
