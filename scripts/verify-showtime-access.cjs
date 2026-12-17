'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const host='https://humanlaier-showtime.lingering-waterfall-88b6.workers.dev/';
const routes=['showtime/index.html','streaming-demo/showtime/index.html'];
const retired=['singlish-compare/','streaming-lab/','streaming-demo/','streaming-lab/nine-tickers-nov22/part-1.mp4','streaming-lab/nine-tickers-nov22/part-2.mp4','streaming-lab/nine-tickers-nov22/part-3.mp4','singlish-compare/high-engagement-180.mp3','streaming-demo/assets/nov17-participation.mp4'];
const local=p=>fs.readFileSync('.pages-build/'+p,'utf8');
async function verify(){
 if(process.argv[2]==='retired'){
  for(const file of require('node:child_process').execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0')){
   if(routes.includes(file))continue;
   assert(!/^(streaming-lab|singlish-compare|streaming-demo)\//.test(file),'Retired file '+file);
   assert(!/\.(mp[34]|flac|wav|webm|mov|m4a|m3u8|ogg)$/i.test(file),'Recording remains '+file);
  }
  return;
 }
 const live=process.argv[2]==='live';
 const read=async p=>{
  if(!live)return local(p);
  const r=await fetch('https://humanlaier.com/'+p+'?revision='+process.env.GITHUB_SHA,{signal:AbortSignal.timeout(20000)});
  assert.equal(r.status,200,p);return r.text();
 };
 if(live){
  const manifest=await read('release.json');
  require('./pages-release-content.cjs').verifyManifest(Buffer.from(manifest),process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256);
  assert.equal(JSON.parse(manifest).commit,process.env.GITHUB_SHA);
  for(const path of retired){
   const r=await fetch('https://humanlaier.com/'+path,{method:'HEAD',signal:AbortSignal.timeout(20000)});
   assert.equal(r.status,404,path);
  }
 }
 for(const p of routes){
  const html=await read(p);
  assert(html.includes('content="0;url='+host+'"')&&html.includes('href="'+host+'"'));
  assert(!/<(script|video|iframe|audio)\b/i.test(html));
 }
 assert((await read('index.html')).includes('Human LAIer'));
 for(const path of ['', 'data.js','media-0-0.bin']){
  const r=await fetch(host+path,{redirect:'manual',signal:AbortSignal.timeout(15000)});
  assert([302,303,307].includes(r.status),'Expected Access challenge '+path+' '+r.status);
  const dest=new URL(r.headers.get('location'));
  assert.equal(dest.origin,'https://hiddenlaier.cloudflareaccess.com');
  assert(dest.pathname.startsWith('/cdn-cgi/access/login/'));
 }
}
verify().catch(e=>{console.error(e);process.exitCode=1});
