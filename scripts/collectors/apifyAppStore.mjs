import { ApifyClient } from 'apify-client';
function nowIso(){return new Date().toISOString();} function cleanText(v){return String(v||'').replace(/\s+/g,' ').trim();} function makeVocId(p,r){return `${p}_${Buffer.from(r).toString('base64url').slice(0,40)}`;} function hashAuthor(s){let h=0;for(let i=0;i<String(s||'').length;i++)h=(h*31+s.charCodeAt(i))>>>0;return `u_${h.toString(36)}`;}
export async function collectAppStoreRecords({apifyToken,actorId='apify/app-store-reviews-scraper',appId='id1032480595',country='in',maxItems=80}={}){
  const warnings=[]; if(!apifyToken){warnings.push('APIFY_TOKEN missing; App Store skipped.');return{records:[],warnings};}
  const client=new ApifyClient({token:apifyToken}); const input={appId,country,maxItems:Math.max(10,Number(maxItems)||80)};
  let items=[]; try{const run=await client.actor(actorId).call(input); const ds=await client.dataset(run.defaultDatasetId).listItems(); items=ds.items||[];}catch(e){warnings.push(`App Store actor failed: ${e.message}`);return{records:[],warnings};}
  const records=[]; for(const it of items){const text=cleanText(it.review||it.text||it.body||it.title); if(!text||text.length<10) continue; const publishedAt=it.date||it.updated||it.reviewedAt||nowIso(); const url=it.url||`https://apps.apple.com/${country}/app/id${String(appId).replace('id','')}`; records.push({voc_id:makeVocId('as',`${url}|${text}`),source_channel:'App Store',source_url:url,author_hash:hashAuthor(it.userName||it.author||'as_user'),published_at:new Date(publishedAt).toISOString(),ingested_at:nowIso(),raw_text:text,service_category:'',journey_stage:'',rating:Number(it.rating||it.score||0)||null});}
  return {records,warnings};
}
