'use strict';
// Public-safe consumer of the already released Focused Fighters evidence.
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../reveal/reveal-core.js'):root.HLRevealCore,node?require('../reveal-tickers/tape-core.js'):root.HLRevealTape);if(node)module.exports=api;else root.HLFocusedFighters=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,R){
 const SESSION='20261122T205428_176734Z_huatzaitcg', MANIFEST='7c298edc8490246fc5461f9332e5161f188c16dd16cec40829d65bcd3ff94e6b', RATE=16000;
 const ASSETS=Object.freeze({
  '/streaming-lab/nine-tickers-nov22/video-manifest.json':'37779680b025e15785342dc06ea03f9efd8c672b75bb451d2c9a1175b3a5237b',
  '/streaming-lab/architecture-decision-nov22/comparison.json':'0eeea83be1955b5a350a616618d8f1c5970510b8111d00dac3b8833b31120f3a',
  '/streaming-demo/reveal/projection.json':'004d508c4981a7a39c8ba55c4ec00fd508b795d582f1b4d62f8d95012b4349a5',
  '/streaming-demo/reveal/ticker-data.json':'41e802056a8b4abce455bda7351b92555c765aec84970ccd5f08969a355b7095',
  '/streaming-demo/reveal-tickers/evidence.json':R.PIN,
  '/streaming-demo/reveal-tickers/roles.json':R.ROLE_PIN,
  '/streaming-demo/reveal-tickers/continuity.json':R.CONTINUITY_PIN,
  '/streaming-demo/reveal-tickers/thumbs-af3d809d.webp':R.THUMB});
 const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x), need=(x,m)=>{if(!x)throw Error(m);};
 const LANE_IDS=['1','3','9'];
 const words=t=>String(t).toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[];
 function model(m,d,p,t,c,roles,continuity){
  need(m.schema==='hl-nov22-original-video-v1'&&m.sessionId===SESSION&&m.originalManifestSha256===MANIFEST&&m.sampleRate===RATE&&m.wordTimingVerified===false&&m.broadcastCompletenessIndependentlyProven===false,'Source manifest mismatch');
  need(Array.isArray(m.parts)&&m.parts.length===3,'Original part inventory');let offset=0;
  const parts=m.parts.map((x,i)=>{need(x.part==='part_00000'+i+'.ts'&&x.filename==='part-'+(i+1)+'.mp4'&&sha(x.sourcePartSha256)&&sha(x.sha256)&&sha(x.sourcePcmSha256)&&Number.isInteger(x.sourceFrames)&&x.sourceFrames>0&&x.pcmExact===true&&x.exactOverlapFrames===x.sourceFrames&&x.originalVideoBitstream===true&&x.originalAudioBitstream===true&&x.videoWidth===640&&x.videoHeight===1280&&x.sourceSeconds===x.sourceFrames/RATE&&Number.isFinite(x.pcmOriginMediaSeconds)&&x.pcmOriginMediaSeconds>=0&&x.mediaSeconds>=x.sourceSeconds&&x.pcmOriginMediaSeconds+x.sourceSeconds<=x.mediaSeconds+.001,'Part/PCM contract');const y={...x,index:i,offset,url:'/streaming-lab/nine-tickers-nov22/'+x.filename};offset+=x.sourceFrames;return y;});
  need(offset===10042710&&m.sourceAudioSeconds===offset/RATE,'Pinned full recording coverage');
  need(d.schema==='hl-architecture-decision-public-v1'&&d.sessionId===SESSION&&d.originalManifestSha256===MANIFEST&&d.totalFrames===offset&&d.humanAccuracyVerified===false&&d.eventMediaClockCalibrated===false&&d.lane10Status==='RESERVED_PENDING_REVIEW','Speech provenance mismatch');
  need(d.lanes['1'].model==='base.en'&&d.lanes['1'].audio==='raw'&&d.lanes['3'].model==='singlish'&&d.lanes['3'].audio==='gate-A'&&d.lanes['3'].context==='none'&&d.lanes['9'].model==='singlish'&&d.lanes['9'].context==='both'&&d.lanes['9'].audio==='gate-A','Speech lane identity');
  let next=0;need(d.clips.length===43,'Original acoustic block roster');
  const clips=d.clips.map((x,i)=>{const a=parts.find(y=>y.part===x.sourcePart);need(a&&x.id==='clip'+String(i).padStart(3,'0')&&sha(x.wavSha256)&&Number.isInteger(x.startFrame)&&Number.isInteger(x.endFrame)&&x.startFrame>=0&&x.endFrame<=a.sourceFrames&&x.frames===x.endFrame-x.startFrame&&x.frames>0&&x.frames<=240000&&x.globalStartFrame===a.offset+x.startFrame&&x.globalEndFrame===a.offset+x.endFrame&&x.globalStartFrame===next,'Block source/clock mismatch');next=x.globalEndFrame;
   const cells=LANE_IDS.map(id=>{const o=x.outputs[id];need(o&&typeof o.text==='string'&&o.text.length<=20000&&Number.isInteger(o.inputFrames)&&o.inputFrames>=0&&o.inputFrames<=x.frames,'Speech cell mismatch');const repetition=x.id==='clip001'&&id==='1'&&o.repeatWords===75;return {id,text:o.text,available:!o.skipReason&&!o.generationTokenLimitReached&&!repetition&&!!o.text.trim(),skip:o.skipReason||null,truncated:o.generationTokenLimitReached===true,repetition,inputFrames:o.inputFrames};});
   return {id:x.id,part:a.index,startFrame:x.startFrame,endFrame:x.endFrame,globalStartFrame:x.globalStartFrame,globalEndFrame:x.globalEndFrame,mediaStart:a.pcmOriginMediaSeconds+x.startFrame/RATE,mediaEnd:a.pcmOriginMediaSeconds+x.endFrame/RATE,wavSha256:x.wavSha256,cells};});need(next===offset,'Speech roster incomplete');
  C.validate(p);need(parts[1].sha256===p.mediaSha256&&parts[1].sourcePartSha256===p.sourceSha256,'Visual/source join');
  const v=R.withPresentations(p,t,c,R.withRoles(p,c,R.makeModel(p,t,c),roles),continuity);
  const observations=new Map();for(const e of [...v.raw.commercial,...v.raw.fleeting])for(const w of e.history){const k=w.ordinal+':'+w.index;need(!observations.has(k),'Duplicate source observation');observations.set(k,{...w,part:1});}
  need(observations.size===302,'Visual source closure');
  return {parts,clips,frames:p.frames,projection:p,view:v,observations,totalFrames:offset};
 }
 function partAt(m,global){need(Number.isFinite(global),'Invalid recording time');const g=Math.max(0,Math.min(m.totalFrames-1,Math.floor(global)));return m.parts.find(p=>g>=p.offset&&g<p.offset+p.sourceFrames);}
 function frameAt(m,part,time){const p=m.parts[part];if(!p||!Number.isFinite(time))return null;const local=Math.floor((time-p.pcmOriginMediaSeconds)*RATE+1e-6);return p.offset+Math.max(0,Math.min(p.sourceFrames-1,local));}
 function blockAt(m,part,time){const p=m.parts[part];if(!p||!Number.isFinite(time)||time<p.pcmOriginMediaSeconds-1e-8||time>=p.pcmOriginMediaSeconds+p.sourceSeconds)return null;const g=frameAt(m,part,time);return m.clips.find(c=>c.globalStartFrame<=g&&g<c.globalEndFrame)||null;}
 function locate(m,global){const p=partAt(m,global),g=Math.max(0,Math.min(m.totalFrames-1,Math.floor(global)));return {part:p.index,time:(g-p.offset)/RATE+p.pcmOriginMediaSeconds};}
 function picture(m,part,time){return part===1?C.exactFrame(m.frames,time):null;}
 function target(m,ordinal){const f=m.frames.find(f=>f.ordinal===ordinal);need(f,'Unavailable source picture');return {part:1,time:C.seekTarget(f),ordinal:f.ordinal,expected:f.time};}
 function inspect(m,part,mediaTime){const f=picture(m,part,mediaTime);if(!f)return null;return {ordinal:f.ordinal,time:f.time,boxes:f.boxes,observations:f.boxes.map((_,i)=>m.observations.get(f.ordinal+':'+i)),primary:R.inspectAt(m.projection,m.view,mediaTime)};}
 function search(m,kind,q){const terms=words(q);need(terms.length>0&&terms.length<=12&&q.length<=160,'Enter a short literal search');const matches=t=>{const a=new Set(words(t));return terms.every(w=>a.has(w));};
  if(kind==='cards')return [...m.observations.values()].filter(w=>w.labels.some(x=>matches(x[2]+' '+(x[3]||'')+' '+(x[4]||'')))).map(w=>({type:'visual',id:w.ordinal+':'+w.index,part:1,ordinal:w.ordinal,thumb:w.thumb,text:w.labels.map(R.label).join(' / '),time:w.time}));
  if(kind==='speech')return m.clips.flatMap(c=>{const cells=c.cells.filter(x=>x.available&&matches(x.text));return cells.length?[{type:'speech',id:c.id,part:c.part,time:c.mediaStart,text:cells.map(x=>'Lane '+x.id+': '+x.text).join('\n')}]:[];});
  throw Error('Unknown search type');
 }
 return {ASSETS,LANE_IDS,RATE,model,partAt,frameAt,blockAt,locate,picture,target,inspect,search};
});
