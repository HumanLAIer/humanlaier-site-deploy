'use strict';
// Recorded-review read model. No acceptance, recognition or sampler decisions.
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../reveal/reveal-core.js'):root.HLRevealCore,node?require('../reveal/reveal-tickers.js'):root.HLRevealTickers);if(node)module.exports=api;else root.HLRevealTape=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,T){
 const PIN='294cbae2735d1b145a9b6a450d6e9830054630cce182c5f91f9101cd70facc65',THUMB='af3d809d86999d2e1f0896adee14b9aebb40aa8ca0f124e3dd589f0fdf325005';
 const AUDIT='aa412bcda3a907e82c9f92eb97a3fd9e49160b37d091f67a143575898b636bee';
 const SOURCE_ARCHIVE='affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474';
 const CATALOGUE='b2128b91ef652fa8202538cab365dd24177758ee0f4e3b6880890604c545a462';
 const GLOBAL='bc1b1bb5ac4297763c2f60551fd9896e4d3817b90e2af6d238659ba7928a00c0',OLD='f81a4e0c8ce9527defc77d62ba9a2f86e20163858fa344fb267605a56360ad75',ORDER='680807afb5678c86b69675a4f5641a2deadf2c6468f86cd6a40bb37de85ee265';
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);const text=x=>typeof x==='string'&&x.length>0&&x.length<=300;const key=(ordinal,index)=>ordinal+':'+index;
 function validate(d,p){C.validate(p);
  need(d&&d.schema==='hl-reveal-tape-candidates-v1'&&d.sourceSha256===C.SOURCE_SHA&&d.mediaSha256===C.MEDIA_SHA&&d.auditSha256===AUDIT&&d.archiveSha256===SOURCE_ARCHIVE,'Recognition source or audit mismatch');
  need(d.catalogueSha256===CATALOGUE&&d.globalEligibilitySha256===GLOBAL&&d.historicalEligibilitySha256===OLD&&d.globalOrderSha256===ORDER,'Catalogue snapshot mismatch');
  need(d.identity==='unresolved'&&d.commercial==='unknown','Unqualified identity or commercial claim');
  const q=d.coverage;need(q&&q.sourceFrames===192&&q.retainedProposals===303&&q.presentedProposals===302&&q.scopeAgreements===181&&q.scopeDisagreements===122&&q.rowBindings===606,'Invalid candidate closure');
  const a=d.catalogueLabels;need(Array.isArray(a)&&a.length===228,'Missing catalogue labels');const assets=new Set(),rows=new Set();
  for(const r of a){need(Array.isArray(r)&&r.length===9&&hex(r[0])&&Number.isInteger(r[1])&&r[1]>=0&&r[1]<238401&&text(r[2])&&(r[3]===null||text(r[3]))&&text(r[4])&&r[4].includes('/')&&text(r[5])&&text(r[6])&&text(r[7])&&['single_declared_direct_print','reviewed_visible_print'].includes(r[8]),'Invalid catalogue assertion');need(!assets.has(r[0])&&!rows.has(r[1]),'Duplicate catalogue asset or row');assets.add(r[0]);rows.add(r[1]);}
  const thumbs=d.thumbs;need(thumbs&&thumbs.sha256===THUMB&&thumbs.bytes===167650&&thumbs.cols===16&&thumbs.w===48&&thumbs.h===68&&thumbs.count===302&&thumbs.kind==='observed-source-crop','Thumbnail provenance mismatch');
  const expected=new Map();for(const f of p.frames)for(let i=0;i<f.boxes.length;i++)expected.set(key(f.ordinal,i),{chunk:f.chunk,thumb:expected.size});
  const absent=p.coverage.unavailable[0];expected.set(key(absent.ordinal,0),{chunk:0,thumb:null});
  need(Array.isArray(d.observations)&&d.observations.length===expected.size&&expected.size===303,'Incomplete observation bindings');
  let agree=0,previous=-1,index=-1;const used=new Set(),seen=new Set();for(const r of d.observations){need(Array.isArray(r)&&r.length===6&&Number.isInteger(r[1])&&Number.isInteger(r[2])&&(r[1]>previous||r[1]===previous&&r[2]>index),'Unordered observation');const k=key(r[1],r[2]),exp=expected.get(k);need(exp&&!seen.has(k)&&r[0]===exp.chunk&&r[5]===exp.thumb,'Wrong observation or crop binding');for(const v of r.slice(3,5)){need(Number.isInteger(v)&&v>=0&&v<a.length,'Unknown candidate index');used.add(v);}need(a[r[3]][4].startsWith('english/')||a[r[3]][4].startsWith('japanese/'),'EN/JA scope mismatch');agree+=r[3]===r[4];seen.add(k);previous=r[1];index=r[2];}
  need(agree===181&&used.size===a.length&&seen.size===expected.size,'Candidate scope/asset closure mismatch');return d;
 }
 function makeModel(p,d,c){T.validate(d,p);validate(c,p);const map=new Map(c.observations.map(r=>[key(r[1],r[2]),r]));
  const raw=T.makeEvents(p,d);const attach=e=>{const r=map.get(key(e.ordinal,e.index));need(r&&r[5]!==null,'Event has no playable candidate');return {...e,labels:[c.catalogueLabels[r[3]],c.catalogueLabels[r[4]]],agree:r[3]===r[4],thumb:r[5]};};
  // Each repeated primary hypothesis is emitted at its last retained observation.
  // Retrospective review, not an assertion that the presentation ended then.
  const commercial=raw.commercial.map(g=>{const last=g.at(-1),first=g[0];return attach({...last,span:last.time-first.time,firstTime:first.time,samples:g.length,observedSeconds:g.reduce((n,e)=>n+e.duration,0)});}).sort((a,b)=>a.time-b.time||a.index-b.index);
  const fleeting=raw.fleeting.map(attach);need(commercial.length===30&&fleeting.length===142,'Event lane closure');return {speech:d.speech,commercial,fleeting,groups:raw.commercial,thumbs:c.thumbs};
 }
 function label(r){return r[2]+(r[3]?' '+r[3]:' · number unavailable');}
 function printContext(r){return r[4].split('/').slice(1).join('/').replace(/-/g,' ')+' · '+r[6];}
 function grouped(events){const groups=[];for(const e of events){const g=groups.at(-1);if(g&&g.time===e.time)g.events.push(e);else groups.push({time:e.time,events:[e]});}return groups;}
 // Panning interpolates DISPLAY positions, never observation or word timestamps.
 // Every group has an actual media anchor; groups at equal timestamps are coalesced.
 function offsetAt(anchors,t,end){if(!anchors.length||!Number.isFinite(t))return 0;let i=0;while(i+1<anchors.length&&t>=anchors[i+1].time)i++;const a=anchors[i],next=anchors[i+1]||{time:end,x:a.x+a.width};if(t<=a.time||next.time<=a.time)return a.x;const u=Math.max(0,Math.min(1,(t-a.time)/(next.time-a.time)));return a.x+(next.x-a.x)*u;}
 function visibleAt(events,t){return Number.isFinite(t)?events.filter(e=>e.time<=t+1e-9):[];}
 return {PIN,THUMB,validate,makeModel,label,printContext,grouped,offsetAt,visibleAt};
});
