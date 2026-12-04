'use strict';
// Recorded-review read model. No acceptance, recognition or sampler decisions.
(function(root,factory){const node=typeof module==='object'&&module.exports;const api=factory(node?require('../reveal/reveal-core.js'):root.HLRevealCore,node?require('../reveal/reveal-tickers.js'):root.HLRevealTickers);if(node)module.exports=api;else root.HLRevealTape=api;})(typeof globalThis!=='undefined'?globalThis:this,function(C,T){
 const PIN='294cbae2735d1b145a9b6a450d6e9830054630cce182c5f91f9101cd70facc65',THUMB='af3d809d86999d2e1f0896adee14b9aebb40aa8ca0f124e3dd589f0fdf325005';
 const CONTINUITY_PIN='407333e84151d93dfb7a92f0817ed5e06cca11e5977de82fc8210a706b5d1356';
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
 // Incident 215: advisory chains of observed positive-priority primary
 // links. No new recognition, physical association or commercial acceptance.
 // Exact retained edges already passed the original veto/bridge/region review.
 function withPresentations(p,d,c,m,x){
  need(x&&x.schema==='hl-reveal-continuity-advisory-v1'&&x.sourceSha256===C.SOURCE_SHA&&x.sourceArchiveSha256===SOURCE_ARCHIVE&&x.packetAuditSha256===AUDIT&&x.roleArtifactSha256==='8ba3ca24c28df6aa8baa922dc52be88f4cbfcc8245203d93f566851a030cb7a5'&&x.reviewCommit==='f649c5d3038da6d9022041026e9e5955d8445a5f'&&x.policy==='existing-adjacent-regional-review-positive-priority-v1'&&x.identity==='unresolved'&&x.commercial==='unknown','Continuity provenance');
  const by=new Map(),frameIdx=new Map(p.frames.map((f,i)=>[f.ordinal,i]));
  for(const e of [...m.raw.commercial,...m.raw.fleeting])for(const w of e.history){need(!by.has(w.thumb),'Duplicate observation');by.set(w.thumb,{...w,role:m.roleFor(w.ordinal,w.index)});}
  need(by.size===302,'Raw source closure');
  const eligible=p.frames.flatMap((f,i)=>{const z=d.primary[i][2];if(!z||m.roleFor(f.ordinal,z[0])!=='P')return [];const row=c.observations.find(r=>r[1]===f.ordinal&&r[2]===z[0]);need(row&&row[5]!==null,'Primary source');return [row[5]];});
  need(JSON.stringify(eligible)===JSON.stringify(x.primary)&&eligible.length===137,'Exact priority primary roster');
  const pred=new Map(),succ=new Map(),allowed=new Set(eligible);
  need(Array.isArray(x.edges)&&x.edges.length===67,'Continuity link closure');
  for(const edge of x.edges){
   need(Array.isArray(edge)&&edge.length===2,'Link schema');const [a,b]=edge,A=by.get(a),B=by.get(b);
   need(allowed.has(a)&&allowed.has(b)&&A&&B&&a<b&&!pred.has(b)&&!succ.has(a)&&A.chunk===B.chunk&&A.track===B.track&&frameIdx.get(B.ordinal)===frameIdx.get(A.ordinal)+1,'Unique adjacent primary link');
   pred.set(b,a);succ.set(a,b);
  }
  const primary=[],covered=new Set();
  for(const a of eligible){
   if(pred.has(a))continue;const history=[];let j=a;
   while(j!==undefined){need(!covered.has(j),'Unique chain member');covered.add(j);history.push(by.get(j));j=succ.get(j);}
   const w=history[0];primary.push({...w,chainId:w.thumb,history,role:'P',presentation:true,nomination:summarizeNominations([w])});
  }
  need(covered.size===137&&primary.length===70,'Presentation advisory closure');
  const secondary=[...by.values()].filter(w=>w.role==='P'&&!covered.has(w.thumb)).map(w=>({...w,history:[w],nomination:summarizeNominations([w]),role:'P',other:true}));
  need(secondary.length===24,'Separate secondary proposals');
  const order=(a,b)=>a.time-b.time||a.index-b.index;
  const primaryByOrdinal=new Map();for(const e of primary)for(const w of e.history){need(!primaryByOrdinal.has(w.ordinal),'Unique priority primary picture');primaryByOrdinal.set(w.ordinal,e);}
  const direct=directIndex(directBytes(),by);
  return {...m,focus:{commercial:primary.sort(order),fleeting:secondary.sort(order)},inspection:{primary:primaryByOrdinal,direct}};
 }
 // The anchor is the first observation; the displayed crop and nominations
 // can only come from the available prefix. Seeking backwards retracts both.
 function snapshot(e,t){
  if(!Number.isFinite(t)||e.time>t+1e-9)return null;
  if(!e.presentation)return e;
  const h=e.history.filter(w=>w.time<=t+1e-9);need(h.length,'Missing causal prefix');
  const w=h.at(-1);return {...w,time:e.time,latestTime:w.time,history:h,role:e.role,presentation:true,chainId:e.chainId,firstTime:e.time,span:w.time-e.time,samples:h.length,nomination:summarizeNominations(h)};
 }
 // Scope agreement is one correlated observation, not two votes. This is a
 // name-level review candidate only: unique name supported by both scopes
 // at any observed picture; never accept a print or override contradictory
 // dual-scope names. All other nominations remain inspectable.
 function describePresentation(e){
  if(!e.presentation)return describeCandidate(e);
  const n=e.nomination,agreement=new Set(e.history.filter(w=>w.labels[0][2]===w.labels[1][2]).map(w=>w.labels[0][2]));
  const name=n.names.length===1?n.names[0]:agreement.size===1?[...agreement][0]:null;
  if(name!==null)return {title:'Candidate: '+name,context:'Name nomination · print unresolved',alt:n.names.length>1?'Other nominations: '+n.names.filter(x=>x!==name).slice(0,3).join(' / '):null};
  return {title:'Identity unresolved',context:'Competing name evidence · print unresolved',alt:'Candidates: '+n.names.slice(0,3).join(' / ')+(n.names.length>3?' +'+(n.names.length-3):'')};
 }

 // Actual original-source pair ledger, projected from independently verified
 // artifact 15896522990 (298 distinct pairs). Advisory only: no new edges.
 const DIRECT_PIN='3b6908f60fb34791f47529684424b388d38af5890dc1d970e364b4e42ed558c4';
 const DIRECT_DATA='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';
 function directBytes(){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=[];let acc=0,bits=0;
  for(const c of DIRECT_DATA){if(c==='=')break;const k=alphabet.indexOf(c);need(k>=0,'Invalid pair encoding');acc=(acc<<6)|k;bits+=6;if(bits>=8){bits-=8;out.push((acc>>bits)&255);}}
  return Uint8Array.from(out);
 }
 function directIndex(bytes,by){
  need(bytes.length===2384&&by.size===302,'Exact pair/observation closure');
  const incoming=new Map(),seen=new Set(),counts=[0,0,0];let nonadjacent=0;
  for(let i=0;i<bytes.length;i+=8){
   const a=bytes[i]+256*bytes[i+1],b=bytes[i+2]+256*bytes[i+3],flags=bytes[i+4],d=flags&3;
   const A=by.get(a),B=by.get(b),k=a+':'+b;
   need(A&&B&&a<b&&A.time<B.time&&A.chunk===B.chunk&&A.track===B.track&&!seen.has(k)&&flags<=31&&d<3&&(flags&24)!==0,'Exact causal pair binding');
   seen.add(k);counts[d]++;
   let n=bytes[i+5]+256*bytes[i+6]+65536*bytes[i+7];
   need(n<531441&&((flags&4)!==0||(n===0&&d===0)),'Regional pair schema');
   const tiles=[];if(flags&4)for(let j=0;j<12;j++){tiles.push(n%3);n=Math.floor(n/3);}
   if((flags&24)===16)nonadjacent++;
   const row={before:A,after:B,decision:['unknown','same','change'][d],tiles,kind:(flags&24)===24?'Adjacent + prior anchor':flags&8?'Adjacent':'Prior anchor'};
   if(!incoming.has(b))incoming.set(b,[]);incoming.get(b).push(row);
  }
  need(seen.size===298&&counts.join(',')==='97,183,18'&&nonadjacent===95,'Original direct-pair counts');
  return {incoming,counts,count:seen.size};
 }
 // Use only the last actually measured picture at or before the presented
 // media clock. A later measured picture without a priority primary ends
 // the last-observation display. No claim of activity or geometry in gaps.
 function inspectAt(p,m,t){
  if(!p||!m||!m.inspection||!Number.isFinite(t))return null;
  const exact=C.exactFrame(p.frames,t),f=exact||p.frames.slice().reverse().find(f=>f.time<=t);
  if(!f)return null;
  const age=Math.max(0,t-f.time),e=m.inspection.primary.get(f.ordinal);
  if(!e)return {state:exact?'measured-none':'gap-none',ordinal:f.ordinal,age};
  const s=snapshot(e,f.time),w=s.history.at(-1);
  need(w.ordinal===f.ordinal,'Inspector observation binding');
  const comparisons=m.inspection.direct.incoming.get(w.thumb)||[];
  need(comparisons.every(x=>x.after.thumb===w.thumb&&x.before.time<w.time),'Inspector causal pair prefix');
  return {state:exact?'measured':'last',ordinal:f.ordinal,age,observation:w,snapshot:s,comparisons};
 }
 function label(r){return r[2]+(r[3]?' '+r[3]:' · number unavailable');}
 function printContext(r){return r[4].split('/').slice(1).join('/').replace(/-/g,' ')+' · '+r[6];}
 function grouped(events){const groups=[];for(const e of events){const g=groups.at(-1);if(g&&g.time===e.time)g.events.push(e);else groups.push({time:e.time,events:[e]});}return groups;}
 // Panning interpolates DISPLAY positions, never observation or word timestamps.
 // Every group has an actual media anchor; groups at equal timestamps are coalesced.
 function offsetAt(anchors,t,end){if(!anchors.length||!Number.isFinite(t))return 0;let i=0;while(i+1<anchors.length&&t>=anchors[i+1].time)i++;const a=anchors[i],next=anchors[i+1]||{time:end,x:a.x+a.width};const hold=Math.min(next.time,Math.max(a.time,Number.isFinite(a.holdUntil)?a.holdUntil:a.time));if(t<=hold||next.time<=hold)return a.x;const u=Math.max(0,Math.min(1,(t-hold)/(next.time-hold)));return a.x+(next.x-a.x)*u;}
 function visibleAt(events,t){return Number.isFinite(t)?events.filter(e=>e.time<=t+1e-9):[];}
 return {PIN,ROLE_PIN,CONTINUITY_PIN,THUMB,DIRECT_PIN,directBytes,directIndex,inspectAt,validate,makeModel,validateRoles,roleRoster,withRoles,withPresentations,snapshot,describePresentation,label,printContext,summarizeNominations,boundaryReviews,describeCandidate,grouped,offsetAt,visibleAt};
});
