'use strict';
// Incident #215/7513530386: actual public verifier formerly accepted a
// same-commit co-mutated app and manifest, and missing generated DSP payload.
// Real Node fetch over isolated loopback HTTP, no mocked verifier/crypto.
// Small synthetic bodies use the actual staged manifest's asset roster.
// These are transport/identity regressions, not model or media validation.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const json=x=>Buffer.from(JSON.stringify(x)+'\n');
const staged=path.resolve(process.argv[2]||'.pages-build');
const base=JSON.parse(fs.readFileSync(path.join(staged,'release.json')));
const prefix='streaming-lab/dsp-analysis-nov22/';
const dspName=prefix+'audio-inputs.json';
const app='streaming-demo/focused-fighters/app.js';
const asrName='streaming-demo/assets/nov17-participation-asr.json';
const videoName='streaming-demo/assets/nov17-participation.mp4';
const files=new Map();
for(const name of Object.keys(base.assets)){
 let bytes=Buffer.from('synthetic fixture '+name);
 if(/\.(mp4|flac|wav)$/.test(name)){
  bytes=Buffer.alloc(32);
  if(name.endsWith('.mp4'))bytes.write('ftyp',4);
  else bytes.write(name.endsWith('.flac')?'fLaC':'RIFF');
 }
 files.set(name,bytes);
}
files.set('index.html',Buffer.from('<html>humanlaier</html>'));
files.set('streaming-demo/featured-bootstrap.js',Buffer.from('video-manifest.json'));
if(!files.has('streaming-demo/featured-evidence.js'))files.set('streaming-demo/featured-evidence.js',Buffer.from('fixture'));
const asr=JSON.parse(fs.readFileSync(path.join(staged,asrName)));
asr.mediaSha256=sha(files.get(videoName));
for(const track of [asr,...asr.alternatives])track.utterances=track.utterances.map(()=>({}));
files.set(asrName,json(asr));
const dsp=JSON.parse(fs.readFileSync(path.join(staged,dspName)));
const dspPaths=Object.values(dsp.assets).map(a=>{
 const name=prefix+a.file,b=files.get(name);
 assert(b,'Staged DSP inventory does not bind '+name);
 a.sha256=sha(b);a.bytes=b.length;return name;
});
assert(dspPaths.length>0);
files.set(dspName,json(dsp));
function manifest(){
 const m=structuredClone(base);
 m.primaryShowcase.mediaSha256=asr.mediaSha256;
 for(const name of Object.keys(m.assets)){
  const b=files.get(name);assert(b,'Fixture asset missing '+name);
  m.assets[name]={sha256:sha(b),bytes:b.length};
 }
 const rows=[...files].map(([name,b])=>[name,b.length,sha(b)]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 m.content={schema:'hl-pages-content-v1',sha256:sha(JSON.stringify(rows)),files:rows.length,bytes:rows.reduce((n,r)=>n+r[1],0)};
 return m;
}
const baseline=manifest(),trusted=json(baseline),expected=sha(trusted);
let returned=trusted,requested=new Set();
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost'),name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
 requested.add(name);
 const b=name==='release.json'?returned:files.get(name);
 if(!b){res.writeHead(404);res.end();return;}
 if(req.headers.range==='bytes=0-31'){
  res.writeHead(206,{'Content-Range':'bytes 0-31/'+b.length,'Content-Length':32});res.end(b.subarray(0,32));return;
 }
 res.writeHead(200,{'Content-Length':b.length});res.end(b);
});
async function run(){
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{
  process.env.HL_PAGES_PUBLIC_ORIGIN='http://127.0.0.1:'+server.address().port;
  process.env.GITHUB_SHA=base.commit;
  process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256=expected;
  const {verify}=require('./verify-live-pages.cjs');
  await verify();for(const p of dspPaths)assert(requested.has(p),'Verifier did not request '+p);
  // Explicit same-commit, co-mutated historical negative. The expectation is
  // independently held; never reseal the trusted expected digest.
  const original=files.get(app);
  files.set(app,Buffer.from('co-mutated application bytes'));
  returned=json(manifest());
  await assert.rejects(verify,/Public release manifest differs from packaged bytes/);
  returned=trusted;
  files.set(app,Buffer.alloc(original.length,0xff));
  await assert.rejects(verify,/Stale production asset/); // changed bytes alone, same length
  files.delete(app);
  await assert.rejects(verify,/Reveal file missing/);
  files.set(app,original);
  const absent=structuredClone(baseline);delete absent.assets[app];
  returned=json(absent);process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256=sha(returned);
  await assert.rejects(verify,/Missing release asset entry/);
  const wrong=structuredClone(baseline);wrong.commit='0'.repeat(40);
  if(wrong.commit===base.commit)wrong.commit='1'.repeat(40);
  returned=json(wrong);process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256=sha(returned);
  await assert.rejects(verify,/A different commit is live/);
  returned=trusted;process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256='f'.repeat(64);
  await assert.rejects(verify,/Public release manifest differs from packaged bytes/);
  delete process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256;
  await assert.rejects(verify,/Expected public manifest SHA256/);
  process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256='';
  await assert.rejects(verify,/Expected public manifest SHA256/);
  process.env.HL_EXPECTED_RELEASE_MANIFEST_SHA256=expected;
  const d=dspPaths[0],body=files.get(d);
  files.delete(d);await assert.rejects(verify,/Missing generated DSP payload/);
  files.set(d,Buffer.alloc(body.length,0xff));await assert.rejects(verify,/Stale generated DSP payload/);
  files.set(d,body);requested=new Set();
  await verify();for(const p of dspPaths)assert(requested.has(p),'Repaired verifier omitted '+p);
  console.log('PAGES_LIVE_ACTUAL_HTTP_NEGATIVE_POSITIVE_PASS '+JSON.stringify({historical:'7513530386',transport:'loopback-real-fetch',generatedInputs:dspPaths.length,negativeControls:10,positiveControls:2,production:false}));
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
}
run().catch(e=>{console.error(e);process.exitCode=1});
