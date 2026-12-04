'use strict';
// Recorded-review read model. No acceptance, recognition or sampler decisions.
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../reveal/reveal-core.js'):root.HLRevealCore,node?require('../reveal/reveal-tickers.js'):root.HLRevealTickers);if(node)module.exports=api;else root.HLRevealTape=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,T){
 const PIN='294cbae2735d1b145a9b6a450d6e9830054630cce182c5f91f9101cd70facc65',THUMB='af3d809d86999d2e1f0896adee14b9aebb40aa8ca0f124e3dd589f0fdf325005';
 const ROLE_PIN='8197fc296a316508ee1f2cf404839fa7cb5ffd81645bff72f1d1ab0d3deb3704';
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
 // Nomination history is descriptive; no vote, acceptance, or inference from agreement.
 function summarizeNominations(history){
  need(Array.isArray(history)&&history.length>0,'Missing nomination history');
  const assets=new Map(),names=new Set(),languages=new Set();
  for(const w of history){need(Array.isArray(w.labels)&&w.labels.length===2,'Incomplete scope history');for(const l of w.labels){need(Array.isArray(l)&&l.length===9&&text(l[0])&&text(l[2])&&text(l[6]),'Invalid nomination');assets.set(l[0],l);names.add(l[2]);languages.add(l[6]);}}
  return {status:assets.size===1?'one-asset':names.size===1?'same-name':'competing-names',assets:[...assets.values()],names:[...names],languages:[...languages],observations:history.length};
 }
 // Cross-epoch adjacency is a review opportunity only. Empty samples break adjacency;
 // equal geometry or catalogue candidates never authorize an automatic merge.
 function boundaryReviews(steps){let previous=null;const out=[];
  for(const s of steps){if(s===null){previous=null;continue;}need(Number.isInteger(s.ticks)&&Number.isInteger(s.ordinal)&&Array.isArray(s.labels)&&s.labels.length===2,'Invalid primary witness');
   if(previous){need(s.ticks>previous.ticks&&s.ordinal>previous.ordinal,'Unordered primary witnesses');
    if(previous.chunk===s.chunk&&previous.track===s.track&&previous.epoch!==s.epoch){out.push({from:[previous.ordinal,previous.index],to:[s.ordinal,s.index],chunk:s.chunk,track:s.track,epochs:[previous.epoch,s.epoch],gapTicks:s.ticks-previous.ticks,sharedAsset:previous.labels.some(a=>s.labels.some(b=>a[0]===b[0])),sharedName:previous.labels.some(a=>s.labels.some(b=>a[2]===b[2])),disposition:'review-only'});}}
   previous=s;
  }return out;
 }
 function describeCandidate(e){const n=e.nomination;need(n&&Array.isArray(n.assets)&&n.assets.length>0,'Missing nomination summary');
  if(n.status==='one-asset')return {title:'Candidate: '+label(n.assets[0]),context:printContext(n.assets[0])+' · unresolved',alt:null};
  if(n.status==='same-name')return {title:'Candidate: '+n.names[0],context:n.assets.length+' asset nominations · print unresolved',alt:'Languages: '+n.languages.join(' / ')};
  need(n.status==='competing-names','Unknown nomination state');const a=n.names.slice(0,3);return {title:'Identity unresolved',context:n.assets.length+' asset nominations · competing names',alt:'Candidates: '+a.join(' / ')+(n.names.length>3?' +'+(n.names.length-3):'')};
 }
 function makeModel(p,d,c){T.validate(d,p);validate(c,p);const map=new Map(c.observations.map(r=>[key(r[1],r[2]),r]));
  const raw=T.makeEvents(p,d);const attach=e=>{const r=map.get(key(e.ordinal,e.index));need(r&&r[5]!==null,'Event has no playable candidate');return {...e,labels:[c.catalogueLabels[r[3]],c.catalogueLabels[r[4]]],agree:r[3]===r[4],thumb:r[5]};};
  // Each repeated primary hypothesis is emitted at its last retained observation.
  // Retrospective review, not an assertion that the presentation ended then.
  const commercial=raw.commercial.map(g=>{const last=g.at(-1),first=g[0],history=g.map(attach);return {...attach({...last,span:last.time-first.time,firstTime:first.time,samples:g.length,observedSeconds:g.reduce((n,e)=>n+e.duration,0)}),history,nomination:summarizeNominations(history)};}).sort((a,b)=>a.time-b.time||a.index-b.index);
  const fleeting=raw.fleeting.map(e=>{const a=attach(e),history=[a];return {...a,history,nomination:summarizeNominations(history)};});
  const primary=p.frames.map((f,i)=>{const x=d.primary[i][2];if(!x)return null;return {...attach({ordinal:f.ordinal,index:x[0],chunk:f.chunk,epoch:x[1],track:x[2],time:f.time}),ticks:f.playbackTicks};});
  const review=boundaryReviews(primary);
  need(commercial.length===30&&fleeting.length===142,'Event lane closure');return {speech:d.speech,commercial,fleeting,groups:raw.commercial,thumbs:c.thumbs,review};
 }
 // Only the retained causal role decisions, never manual labels.
 function roleRoster(p,c){const f=new Map(p.frames.map(x=>[x.ordinal,x])),u=p.coverage.unavailable[0];return c.observations.map(r=>[r[0],r[1],r[2],r[5],r[5]===null?u.sourceTicks:f.get(r[1]).playbackTicks-p.coverage.offsetTicks]);}
 function validateRoles(d,p,c){
  need(d&&d.schema==='hl-reveal-advisory-roles-v1'&&d.sourceSha256===C.SOURCE_SHA&&d.mediaSha256===C.MEDIA_SHA&&d.sourceArchiveSha256===SOURCE_ARCHIVE&&d.candidateSha256===PIN,'Role source binding mismatch');
  need(d.roleArtifactSha256==='8ba3ca24c28df6aa8baa922dc52be88f4cbfcc8245203d93f566851a030cb7a5'&&d.roleStudySha256==='2f9dbbc1ba3722f63c64d0b58643a2d587547f4ee3ae11645486abfc6a2377ac'&&d.rosterSha256==='43db887111d3f8c1f006407e780e14ae6e16b5516dca83187e3cbf0f7bcbf94a'&&d.sourceOriginPts===135000&&d.timebase==='1/90000'&&d.policy==='geometry-or-registered-activity-advisory-v1','Unverified role provenance');
  need(d.commercial==='unknown'&&d.identity==='unresolved'&&d.actualSuppressed===0,'Unqualified role claim');
  need(typeof d.roleCodes==='string'&&/^[PBU]{303}$/.test(d.roleCodes)&&c.observations.length===303,'Incomplete advisory role closure');
  const counts=[...d.roleCodes].reduce((m,x)=>(m[x]++,m),{P:0,B:0,U:0});
  need(counts.P===162&&counts.B===45&&counts.U===96,'Historical role projection mismatch');
  need(roleRoster(p,c).every(x=>Number.isInteger(x[4])&&x[4]>=0),'Invalid role clock');return d;
 }
 function withRoles(p,c,m,d){
  validateRoles(d,p,c);
  const roles=new Map(c.observations.map((r,i)=>[key(r[1],r[2]),d.roleCodes[i]]));
  const roleFor=(o,i)=>{const x=roles.get(key(o,i));need(x!==undefined,'Missing proposal role');return x;};
  const annotate=e=>{const counts=e.history.reduce((a,w)=>(a[roleFor(w.ordinal,w.index)]++,a),{P:0,B:0,U:0});return {...e,role:counts.P?'P':counts.B===e.history.length?'B':'U',roleCounts:counts};};
  const commercial=m.commercial.map(annotate),individual=m.fleeting.map(annotate),seen=new Set();
  for(const e of [...commercial,...individual])for(const w of e.history){const k=key(w.ordinal,w.index);need(!seen.has(k),'Duplicate raw observation');seen.add(k);}
  const lookup=new Map(c.observations.map(r=>[key(r[1],r[2]),r]));
  // Raw review includes observations omitted by the old event tape.
  // No new event, merge, or inference.
  for(const f of p.frames)for(const [index,b] of f.boxes.entries()){
   const k=key(f.ordinal,index);if(seen.has(k))continue;
   const r=lookup.get(k);need(r&&r[5]!==null,'Missing other observation');
   const e={time:f.time,ordinal:f.ordinal,chunk:f.chunk,epoch:b.epoch,track:b.track,index,single:b.single,cutoff:b.cutoff,duration:f.duration,labels:[c.catalogueLabels[r[3]],c.catalogueLabels[r[4]]],agree:r[3]===r[4],thumb:r[5],other:true};
   individual.push(annotate({...e,history:[e],nomination:summarizeNominations([e])}));seen.add(k);
  }
  individual.sort((a,b)=>a.time-b.time||a.index-b.index);
  const raw={commercial,fleeting:individual},attention={commercial:commercial.filter(e=>e.role==='P'),fleeting:individual.filter(e=>e.role==='P')};
  need(seen.size===302&&commercial.length===30&&individual.length===199&&individual.filter(e=>e.other).length===57,'All playable observations preserved');
  need(attention.commercial.length===24&&attention.fleeting.length===85,'Actual advisory partition mismatch');
  return {...m,raw,attention,roleFor};
 }
 function label(r){return r[2]+(r[3]?' '+r[3]:' · number unavailable');}
 function printContext(r){return r[4].split('/').slice(1).join('/').replace(/-/g,' ')+' · '+r[6];}
 function grouped(events){const groups=[];for(const e of events){const g=groups.at(-1);if(g&&g.time===e.time)g.events.push(e);else groups.push({time:e.time,events:[e]});}return groups;}
 // Panning interpolates DISPLAY positions, never observation or word timestamps.
 // Every group has an actual media anchor; groups at equal timestamps are coalesced.
 function offsetAt(anchors,t,end){if(!anchors.length||!Number.isFinite(t))return 0;let i=0;while(i+1<anchors.length&&t>=anchors[i+1].time)i++;const a=anchors[i],next=anchors[i+1]||{time:end,x:a.x+a.width};if(t<=a.time||next.time<=a.time)return a.x;const u=Math.max(0,Math.min(1,(t-a.time)/(next.time-a.time)));return a.x+(next.x-a.x)*u;}
 function visibleAt(events,t){return Number.isFinite(t)?events.filter(e=>e.time<=t+1e-9):[];}
 return {PIN,ROLE_PIN,THUMB,validate,makeModel,validateRoles,roleRoster,withRoles,label,printContext,summarizeNominations,boundaryReviews,describeCandidate,grouped,offsetAt,visibleAt};
});
