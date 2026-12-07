'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const {chromium}=require('playwright');
const H=b=>crypto.createHash('sha256').update(b).digest('hex'),origin='https://humanlaier.com',release='27e0c1366fe2e88f52a8cb829b469317c7e48b77';
(async()=>{
 const source=JSON.parse(fs.readFileSync(process.env.RUNNER_TEMP+'/vc012-source.json')),lower=source.lower;
 const get=async path=>{const r=await fetch(origin+path+(path.includes('?')?'&':'?')+'vc012='+release.slice(0,12),{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});assert.equal(r.status,200,path);return Buffer.from(await r.arrayBuffer())};
 const manifest=JSON.parse(await get('/release.json'));assert.equal(manifest.commit,release,'different revision live');
 const assets=['streaming-demo/focused-fighters/index.html','streaming-demo/focused-fighters/core.js','streaming-demo/focused-fighters/app.js','streaming-demo/focused-fighters/multipart-evidence.json','streaming-demo/focused-fighters/speech-evidence.json','streaming-demo/focused-fighters/review-evidence.json','streaming-demo/focused-fighters/retained-picture-evidence.json','streaming-lab/nine-tickers-nov22/video-manifest.json','streaming-lab/architecture-decision-nov22/comparison.json'];
 for(const path of assets){const b=await get('/'+path);assert.equal(H(b),manifest.assets[path].sha256,path);assert.equal(b.length,manifest.assets[path].bytes);if(!path.endsWith('.html'))assert.equal(H(b),H(fs.readFileSync(path)),path+' exact checkout');}
 const mp=JSON.parse(fs.readFileSync('streaming-demo/focused-fighters/multipart-evidence.json'));
 const b=await chromium.launch({headless:true,channel:'chrome'});const p=await b.newPage({viewport:{width:1440,height:900}});let reserve=0,errors=[],seeks=[];
 p.on('pageerror',e=>errors.push(e.message));
 // Never open the separately reserved Nov17 media even accidentally.
 await p.route('**/commercial-180.mp4*',async r=>{reserve++;await r.abort()});
 try{
  await p.goto(origin+'/streaming-demo/focused-fighters/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>document.querySelectorAll('#blockNav button').length===43&&document.querySelector('#navigation').dataset.state==='block',{},{timeout:30000});
  assert.deepEqual(await p.locator('.ticker-row').evaluateAll(x=>x.map(a=>a.dataset.lane)),['baseline','research','commercial','fleeting']);
  await p.locator('#visualReview > summary').click();
  async function search(kind,q){await p.locator('#kind').selectOption(kind);await p.locator('#query').fill(q);await p.locator('#searchForm button').click();}
  async function seek(part,ordinal){
   const row=mp.parts[part].rows.find(x=>x[0]===ordinal);assert(row&&row[8]!==null);
   await p.locator('#results [data-source="'+part+':'+ordinal+'"]').click();
   await p.waitForFunction(({part,ordinal})=>{const n=document.querySelector('#navigation');return n.dataset.state==='picture'&&Number(n.dataset.part)===part&&Number(n.dataset.ordinal)===ordinal},{part,ordinal},{timeout:25000});
   const n=await p.evaluate(()=>{const n=document.querySelector('#navigation'),v=document.querySelector('#video');return {part:Number(n.dataset.part),ordinal:Number(n.dataset.ordinal),mediaTime:Number(n.dataset.mediaTime),currentTime:v.currentTime,src:v.currentSrc,latency:Number(n.dataset.latency)}});
   assert(n.src.endsWith('part-'+(part+1)+'.mp4'));const delta=Math.round(n.mediaTime*90000)-row[8];assert(Math.abs(delta)<=180);
   assert(n.currentTime>=row[8]/90000-.003&&n.currentTime<(row[8]+row[9])/90000+.003);
   seeks.push({part,ordinal,error_ticks:delta,latency_ms:n.latency});
  }
  await search('context',lower.name);assert.equal(await p.locator('#results [data-context-witness=rank] [data-source="'+lower.part+':'+lower.ordinal+'"]').count(),0);
  await search('retained',lower.name);assert.equal(await p.locator('#results [data-source="'+lower.part+':'+lower.ordinal+'"]').count(),1);await seek(lower.part,lower.ordinal);
  for(const [part,ord] of [[0,0],[1,528],[2,0]]){await search('retained',(part+1)+':'+ord);await seek(part,ord)}
  await search('retained','2:4');assert.equal(await p.locator('#results [data-source]').count(),0);assert.match(await p.locator('#results').textContent(),/unavailable/);
  await p.locator('#blockNav [data-block="clip039"]').click();
  await p.waitForFunction(()=>{const v=document.querySelector('#video');return document.querySelector('#navigation').dataset.state==='block'&&v.currentSrc.endsWith('part-2.mp4')&&Math.abs(v.currentTime-270)<.06},{},{timeout:25000});
  assert.equal(reserve,0);assert.deepEqual(errors,[]);
  const out={schema:'vc012-live-public-v1',revision:release,verified_assets:assets.length,seeks,lower_rank_ordinary_retrieved:true,lower_rank_context_missing:true,unknown_no_seek:true,clip039_seek:true,default_four_tickers:true,reserve_media_requests:reserve,production_release_changed:false};
  fs.writeFileSync(process.env.RUNNER_TEMP+'/vc012-live.json',JSON.stringify(out));console.log(JSON.stringify(out));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
