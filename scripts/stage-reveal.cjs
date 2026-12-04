'use strict';
// Build-time source-to-playback qualification. No sampling policy or inference.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),cp=require('node:child_process'),assert=require('node:assert/strict');
const C=require('../streaming-demo/reveal/reveal-core.js');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const ARCHIVE='affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474';
const PINS=['42c289af5e2deb9710f14a20028f29e73c97c19885eba12b6a9f93cbc6f369ca','d3fdf8cfe29c6d4a2b6ddb7c1bf20228a19bab0fba3b69908ead7a71ec4bc3a3','adac7389bba6f24b8001cc06374a08eff539e206c61ba4d03849f28d4f0ab8cf'];
function decodeInput(doc){assert.equal(doc.schema,'hl-reveal-retained-compact-v1');assert.equal(doc.sourceSha256,C.SOURCE_SHA);assert.equal(doc.mediaSha256,C.MEDIA_SHA);assert.equal(doc.archiveSha256,ARCHIVE);assert.equal(doc.chunks.length,3);const rows=[];let lastOrd=-1,lastPts=-1;for(const [ci,ch] of doc.chunks.entries()){assert.equal(ch.chunk,ci);assert.equal(ch.sha256,PINS[ci]);assert.equal(ch.rows,64);assert(ch.payload.length<=8000);const b=zlib.inflateSync(Buffer.from(ch.payload,'base64'),{maxOutputLength:10000});assert.equal(sha(b),PINS[ci],'Immutable projected input digest');let o=0,proposals=0,empty=0;for(let i=0;i<64;i++){assert(o+39<=b.length);const ordinal=b.readUInt16LE(o),ticks=b.readUInt32LE(o+2),rgb=b.subarray(o+6,o+38).toString('hex'),count=b[o+38];o+=39;assert(ordinal>lastOrd&&ticks>lastPts&&count<=32);lastOrd=ordinal;lastPts=ticks;proposals+=count;empty+=!count;const boxes=[];for(let j=0;j<count;j++){assert(o+27<=b.length);const quad=Array.from({length:8},(_,k)=>b.readInt16LE(o+2*k)/10);const flags=b[o+16],score=b.readUInt16LE(o+17)/1000,track=b.readUInt16LE(o+19),epoch=b.readUInt16LE(o+21),q=b.readInt32LE(o+23);o+=27;assert(flags<=3&&score<=1&&track>0&&epoch>0);boxes.push({quad,single:!!(flags&1),cutoff:!!(flags&2),score,track,epoch,q:q===-1?null:q/100});}rows.push({ordinal,ticks,rgb,chunk:ci,boxes});}assert.equal(o,b.length);assert.equal(proposals,[121,75,107][ci]);assert.equal(empty,[2,4,6][ci]);}assert.equal(rows[0].ordinal,0);assert.equal(rows[0].ticks,0);return rows;}
// This is the one pinned Nov22 remux, not a general ordinal mapping. Its
// container includes 5964 encoded samples; its normal presentation decode
// exposes 5963 pictures. Source ordinal 4 is absent at its mapped PTS.
const SOURCE_NATIVE=5964,PRESENTED_NATIVE=5963,OFFSET=8370;
const UNAVAILABLE=Object.freeze({ordinal:4,sourceTicks:18000,proposals:1,reason:'absent-from-pinned-playback'});
function bindTimes(rows,probe){
 assert.equal(probe.streams.length,1);const s=probe.streams[0];
 assert.equal(s.codec_name,'h264');assert.equal(s.width,640);assert.equal(s.height,1280);
 assert([undefined,'N/A','0:1','1:1'].includes(s.sample_aspect_ratio),'Explicit non-square sample aspect ratio is not qualified');
 assert(!(s.side_data_list||[]).some(x=>x.rotation!==undefined&&Number(x.rotation)!==0),'Rotated media not qualified');
 assert(Math.abs(Number(probe.format.start_time))<=1e-6,'Nonzero container origin requires separate mapping');
 assert.equal(s.time_base,'1/90000','Pinned playback timebase');
 assert.equal(probe.frames.length,PRESENTED_NATIVE,'Pinned presented frame count');
 const framePts=probe.frames.map(f=>{assert.equal(f.width,640);assert.equal(f.height,1280);assert(Number.isSafeInteger(f.best_effort_timestamp));return f.best_effort_timestamp;});
 assert.equal(framePts[0],OFFSET,'Pinned source-to-playback origin');
 const byPts=new Map();for(let i=0;i<framePts.length;i++){if(i)assert(framePts[i]>framePts[i-1],'Ambiguous playback PTS');byPts.set(framePts[i],i);}
 assert.equal(rows.length,192);const missing=[],frames=[];
 for(const r of rows){
   const playbackTicks=r.ticks+OFFSET,i=byPts.get(playbackTicks);
   if(i===undefined){missing.push({ordinal:r.ordinal,sourceTicks:r.ticks,proposals:r.boxes.length,reason:'absent-from-pinned-playback'});continue;}
   const n=framePts[i+1];assert(n!==undefined&&n>playbackTicks);
   const duration=(n-playbackTicks)/90000;assert(duration>0&&duration<.2);
   frames.push({ordinal:r.ordinal,playbackOrdinal:i,playbackTicks,chunk:r.chunk,time:playbackTicks/90000,duration,boxes:r.boxes});
 }
 assert.deepEqual(missing,[UNAVAILABLE],'Unexpected missing or substituted measured picture');
 assert.equal(frames.length,191);assert.equal(frames.reduce((sum,f)=>sum+f.boxes.length,0),302);
 assert.equal(frames.filter(f=>!f.boxes.length).length,12);
 return {frames,coverage:{sourceNativeFrames:SOURCE_NATIVE,playbackFrames:PRESENTED_NATIVE,retainedFrames:rows.length,retainedProposals:rows.reduce((sum,r)=>sum+r.boxes.length,0),offsetTicks:OFFSET,unavailable:missing}};
}
function verifyHashes(rows,frames,report){
 assert.match(report,/^#tb 0: 1\/90000\s*$/m,'Exact hash-output timebase');
 const hashes=report.split(/\r?\n/).filter(s=>/^\s*0\s*,/.test(s)).map(s=>{const a=s.split(',').map(x=>x.trim());assert.equal(a.length,6);assert.equal(Number(a[4]),640*1280*3);assert.match(a[5],/^[a-f0-9]{64}$/);assert(Number.isSafeInteger(Number(a[2])));return {ticks:Number(a[2]),hash:a[5]};});
 assert.equal(hashes.length,frames.length,'Decoded presented observation closure');
 const source=new Map(rows.map(r=>[r.ordinal,r]));
 for(let i=0;i<frames.length;i++){const f=frames[i];assert.equal(hashes[i].ticks,f.playbackTicks,'Hash report PTS mismatch');assert.equal(hashes[i].hash,source.get(f.ordinal).rgb,'Decoded RGB mismatch at source ordinal '+f.ordinal);}
}
function stageReveal(root,dest){const input=JSON.parse(fs.readFileSync(path.join(root,'scripts/reveal-retained-input.json'),'utf8'));const rows=decodeInput(input);const media=path.join(dest,C.MEDIA.slice(1));assert.equal(sha(fs.readFileSync(media)),C.MEDIA_SHA,'Public media digest');const manifest=JSON.parse(fs.readFileSync(path.join(dest,'streaming-lab/nine-tickers-nov22/video-manifest.json'),'utf8'));const m=manifest.parts[1];assert.equal(manifest.originalManifestSha256,'7c298edc8490246fc5461f9332e5161f188c16dd16cec40829d65bcd3ff94e6b');assert.equal(m.sourcePartSha256,C.SOURCE_SHA);assert.equal(m.sha256,C.MEDIA_SHA);assert.equal(m.originalVideoBitstream,true);assert.equal(m.videoWidth,640);assert.equal(m.videoHeight,1280);
 const probe=JSON.parse(cp.execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_frames','-show_streams','-show_format','-show_entries','stream=codec_name,width,height,sample_aspect_ratio,time_base:stream_side_data=rotation:format=start_time:frame=best_effort_timestamp,width,height','-of','json',media],{encoding:'utf8',timeout:120000,maxBuffer:16*1024*1024}));const {frames,coverage}=bindTimes(rows,probe);
 // Balanced expression avoids FFmpeg's expression parser depth limit at 191 terms.
 const combine=terms=>terms.length===1?terms[0]:'('+combine(terms.slice(0,terms.length>>1))+'+'+combine(terms.slice(terms.length>>1))+')';
 const expr=combine(frames.map(f=>'eq(n\\,'+f.playbackOrdinal+')'));const report=cp.execFileSync('ffmpeg',['-nostdin','-v','error','-copyts','-threads','1','-i',media,'-map','0:v:0','-an','-filter_threads','1','-vf','select='+expr+',format=rgb24','-fps_mode','passthrough','-c:v','rawvideo','-threads','1','-enc_time_base','1:90000','-frames:v',String(frames.length),'-f','framehash','-hash','sha256','pipe:1'],{encoding:'utf8',timeout:120000,maxBuffer:1024*1024});verifyHashes(rows,frames,report);
 const projection=C.validate({schema:'hl-reveal-observed-v2',sourceSha256:C.SOURCE_SHA,mediaSha256:C.MEDIA_SHA,media:C.MEDIA,width:640,height:1280,mapping:'exact-native-rgb-and-pts',mode:'recorded-research',identity:'unresolved',commercial:'unknown',coverage,start:frames[0].time,end:frames.at(-1).time+frames.at(-1).duration,frames});fs.writeFileSync(path.join(dest,'streaming-demo/reveal/projection.json'),JSON.stringify(projection)+'\n');console.log('REVEAL_SOURCE_VERIFIED '+JSON.stringify({frames:frames.length,proposals:frames.reduce((s,r)=>s+r.boxes.length,0),empty:frames.filter(r=>!r.boxes.length).length,coverage,start:projection.start,end:projection.end,pixels:'exact',decoder:cp.execFileSync('ffmpeg',['-version'],{encoding:'utf8',timeout:5000}).split('\n')[0]}));return projection;}
module.exports={stageReveal,decodeInput,bindTimes,verifyHashes};
