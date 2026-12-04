'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const C=require('../streaming-demo/reveal/reveal-core.js');
const T=require('../streaming-demo/reveal/reveal-tickers.js');
const A=require('./stage-reveal.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const MANIFEST='7c298edc8490246fc5461f9332e5161f188c16dd16cec40829d65bcd3ff94e6b';
const SOURCE_MANIFEST='8594e0d859723075454531cbc11ada7d7bc93f51d83ff31ae595bff73ff77a4a';
const ARCHIVE='affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474';
const PRIMARY='a74b3e80affa83f96d1e72ab0013a1d67dc4179b9033cefe31ba2a3b8fd3cf3a';
const VIDEO_MANIFEST='37779680b025e15785342dc06ea03f9efd8c672b75bb451d2c9a1175b3a5237b';
function readPinned(file,digest){const b=fs.readFileSync(file);assert.equal(sha(b),digest,'Unexpected retained evidence: '+path.basename(file));return JSON.parse(b);}
function speechProjection(comparison,manifest){
 assert.equal(manifest.sessionId,'20261122T205428_176734Z_huatzaitcg');assert.equal(manifest.originalManifestSha256,MANIFEST);assert.equal(manifest.sampleRate,16000);
 const m=manifest.parts[1];assert.equal(m.part,'part_000001.ts');assert.equal(m.sourcePartSha256,T.SOURCE);assert.equal(m.sha256,T.MEDIA);assert.equal(m.sourcePcmSha256,T.PCM);assert.equal(m.pcmOriginMediaSeconds,0);assert.equal(m.pcmExact,true);assert.equal(m.exactOverlapFrames,m.sourceFrames);assert.equal(m.originalAudioBitstream,true);
 assert.equal(comparison.schema,'hl-architecture-decision-public-v1');assert.equal(comparison.sessionId,manifest.sessionId);assert.equal(comparison.originalManifestSha256,MANIFEST);assert.equal(comparison.sourceManifestSha256,SOURCE_MANIFEST);assert.equal(comparison.humanAccuracyVerified,false);
 assert.deepEqual(comparison.lanes['1'],{audio:'raw',context:'none',label:'Stock Base.en',model:'base.en',reused:true});assert.deepEqual(comparison.lanes['9'],{audio:'gate-A',context:'both',label:'Participants + products',model:'singlish'});assert.equal(comparison.lane10Status,'RESERVED_PENDING_REVIEW');
 const rows=comparison.clips.filter(c=>c.sourcePart===m.part&&c.startFrame<720000);assert.equal(rows.length,3);
 return rows.map((c,i)=>{assert.equal(c.id,'clip0'+(21+i));assert.equal(c.startFrame,i*240000);assert.equal(c.endFrame,(i+1)*240000);assert.equal(c.globalStartFrame,manifest.parts[0].sourceFrames+c.startFrame);assert.equal(c.globalEndFrame,manifest.parts[0].sourceFrames+c.endFrame);assert.equal(c.frames,240000);assert.match(c.wavSha256,/^[0-9a-f]{64}$/);const a=c.outputs['1'],b=c.outputs['9'];assert.equal(a.inputFrames,240000);assert(b.inputFrames>0&&b.inputFrames<=240000);assert([a,b].every(o=>o.skipReason===null&&o.generationTokenLimitReached===false&&typeof o.text==='string'&&o.text.length>0&&o.text.length<=2048));return {id:c.id,start:c.startFrame/16000,end:c.endFrame/16000,baseline:a.text,research:b.text};});
}
function primaryProjection(doc,rows,p){
 assert.equal(doc.schema,'hl-reveal-primary-review-v1');assert.equal(doc.archiveSha256,ARCHIVE);assert.equal(doc.sourceSha256,T.SOURCE);assert.equal(doc.commercialStatus,'unknown');assert.equal(doc.rows.length,rows.length);const byOrdinal=new Map();
 for(let i=0;i<rows.length;i++){const r=rows[i],a=doc.rows[i];assert(Array.isArray(a)&&a.length===5);assert.deepEqual(a.slice(0,4),[r.chunk,r.ordinal,r.ticks,r.boxes.length]);const x=a[4];if(r.boxes.length){assert(Array.isArray(x)&&x.length===3&&Number.isInteger(x[0])&&x[0]>=0&&x[0]<r.boxes.length);assert.deepEqual(x.slice(1),[r.boxes[x[0]].epoch,r.boxes[x[0]].track]);}else assert.equal(x,null);assert(!byOrdinal.has(r.ordinal));byOrdinal.set(r.ordinal,a);}
 assert.equal(rows.length,p.frames.length+p.coverage.unavailable.length);const unavailable=new Set(p.coverage.unavailable.map(x=>x.ordinal));const mapped=p.frames.map(f=>{const a=byOrdinal.get(f.ordinal);assert(a&&!unavailable.has(f.ordinal));assert.equal(a[0],f.chunk);assert.equal(a[2]+p.coverage.offsetTicks,f.playbackTicks);assert.equal(a[3],f.boxes.length);return [f.chunk,f.ordinal,a[4]];});
 assert.deepEqual([...byOrdinal.keys()].filter(n=>!p.frames.some(f=>f.ordinal===n)),[...unavailable]);return mapped;
}
function project(root,p){C.validate(p);const read=(rel,digest)=>readPinned(path.join(root,rel),digest);const cmp=read('streaming-lab/architecture-decision-nov22/comparison.json',T.COMPARISON),manifest=read('streaming-lab/nine-tickers-nov22/video-manifest.json',VIDEO_MANIFEST),primary=read('scripts/reveal-primary-review.json',PRIMARY);const rows=A.decodeInput(JSON.parse(fs.readFileSync(path.join(root,'scripts/reveal-retained-input.json'),'utf8')));return T.validate({schema:'hl-reveal-four-tickers-v1',sourceSha256:T.SOURCE,mediaSha256:T.MEDIA,comparisonSha256:T.COMPARISON,sourcePcmSha256:T.PCM,pcmOriginMediaSeconds:0,mode:'recorded-review',commercialStatus:'unknown',exposureProxy:'primary-repeated-observed-span-v1',humanAccuracyVerified:false,wordTimingVerified:false,speechLanes:{baseline:'1',research:'9'},speech:speechProjection(cmp,manifest),primary:primaryProjection(primary,rows,p)},p);}
function stageTickers(root,dest,p){const d=project(root,p);fs.writeFileSync(path.join(dest,'streaming-demo/reveal/ticker-data.json'),JSON.stringify(d)+'\n');const events=T.makeEvents(p,d);console.log('REVEAL_FOUR_TICKERS_SOURCE_VERIFIED '+JSON.stringify({speechBlocks:d.speech.length,primaryFrames:d.primary.filter(x=>x[2]!==null).length,presentationHypotheses:events.commercial.length,singleObservations:events.fleeting.length,commercialStatus:d.commercialStatus,modelCalls:0}));return d;}
module.exports={readPinned,speechProjection,primaryProjection,project,stageTickers};
