import { ApifyClient } from 'apify-client';
function nowIso(){return new Date().toISOString();} function cleanText(v){return String(v||'').replace(/\s+/g,' ').trim();} function makeVocId(p,r){return `${p}_${Buffer.from(r).toString('base64url').slice(0,40)}`;} function hashAuthor(s){let h=0;for(let i=0;i<String(s||'').length;i++)h=(h*31+s.charCodeAt(i))>>>0;return `u_${h.toString(36)}`;}
export async function collectPlayStoreRecords({apifyToken,actorId='masait/apify-google-play-reviews-scraper',appId='com.urbanclap.urbanclap',maxItems=80}={}){
  const warnings=[]; if(!apifyToken){warnings.push('APIFY_TOKEN missing; Google Play skipped.');return{records:[],warnings};}
  const client=new ApifyClient({token:apifyToken}); const input={appId,country:'in',lang:'en',maxItems:Math.max(10,Number(maxItems)||80)};
  let items=[]; try{const run=await client.actor(actorId).call(input); const ds=await client.dataset(run.defaultDatasetId).listItems(); items=ds.items||[];}catch(e){warnings.push(`Play Store actor failed: ${e.message}`);return{records:[],warnings};}
  const records=[]; for(const it of items){const text=cleanText(it.text||it.content||it.reviewText); if(!text||text.length<10) continue; const publishedAt=it.at||it.date||it.reviewDate||nowIso(); const url=it.url||`https://play.google.com/store/apps/details?id=${appId}`; records.push({voc_id:makeVocId('gp',`${url}|${text}`),source_channel:'Google Play',source_url:url,author_hash:hashAuthor(it.userName||it.userId||'gp_user'),published_at:new Date(publishedAt).toISOString(),ingested_at:nowIso(),raw_text:text,service_category:'',journey_stage:'',rating:Number(it.score||it.rating||0)||null});}
  return {records,warnings};
}
