'use strict';
// Read-only recorded-review tickers. Never change vision proposals or accept identity.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.HLRevealTickers=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const SOURCE='cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827';
 const MEDIA='bb099eaa5d8698d490a636550f5c8bff008b3087981dacf514ed3e5ddf13c7bc';
 const COMPARISON='0eeea83be1955b5a350a616618d8f1c5970510b8111d00dac3b8833b31120f3a';
 const PCM='6ebd469b1218bd93e515d8041c0f2143e1acc65b34ddf30baf40f3a4af1b18f4';
 const need=(ok,msg)=>{if(!ok)throw Error(msg);};
 function validate(d,p){
  need(d&&d.schema==='hl-reveal-four-tickers-v1'&&d.sourceSha256===SOURCE&&d.mediaSha256===MEDIA&&p?.sourceSha256===SOURCE&&p.mediaSha256===MEDIA,'Ticker source mismatch');
  need(d.comparisonSha256===COMPARISON&&d.sourcePcmSha256===PCM&&d.pcmOriginMediaSeconds===0&&d.mode==='recorded-review'&&d.commercialStatus==='unknown','Ticker evidence/clock mismatch');
  need(d.exposureProxy==='primary-repeated-observed-span-v1','Unsupported commercial proxy');
  need(d.speechLanes?.baseline==='1'&&d.speechLanes?.research==='9'&&d.humanAccuracyVerified===false&&d.wordTimingVerified===false,'Unsupported speech claim');
  need(Array.isArray(d.speech)&&d.speech.length===3,'Incomplete speech windows');
  d.speech.forEach((w,i)=>need(w.id==='clip0'+(21+i)&&w.start===15*i&&w.end===15*(i+1)&&[w.baseline,w.research].every(s=>typeof s==='string'&&s.length>0&&s.length<=2048),'Invalid speech window'));
  need(Array.isArray(d.primary)&&d.primary.length===p.frames.length,'Incomplete primary review mapping');
  let n=0;
  for(let i=0;i<p.frames.length;i++){
   const f=p.frames[i],r=d.primary[i];
   need(Array.isArray(r)&&r.length===3&&r[0]===f.chunk&&r[1]===f.ordinal,'Primary observation mismatch');
   const x=r[2];
   if(!f.boxes.length){need(x===null,'Unexpected primary on empty frame');continue;}
   need(Array.isArray(x)&&x.length===3&&Number.isInteger(x[0])&&x[0]>=0&&x[0]<f.boxes.length,'Missing primary proposal');
   const b=f.boxes[x[0]];need(x[1]===b.epoch&&x[2]===b.track,'Primary hypothesis mismatch');n++;
  }
  need(n===179,'Incomplete primary review closure');return d;
 }
 function speechAt(d,t){return Number.isFinite(t)?d.speech.find(w=>t>=w.start&&t<w.end)||null:null;}
 function makeEvents(p,d){validate(d,p);const groups=new Map(),fleeting=[];
  for(let i=0;i<p.frames.length;i++){
   const f=p.frames[i],primary=d.primary[i][2];
   const event=(b,index)=>({time:f.time,ordinal:f.ordinal,chunk:f.chunk,epoch:b.epoch,track:b.track,index,single:b.single,cutoff:b.cutoff,duration:f.duration});
   if(primary){const b=f.boxes[primary[0]];if(!b.single){const key=[f.chunk,b.epoch,b.track].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(event(b,primary[0]));}}
   for(let j=0;j<f.boxes.length;j++)if(f.boxes[j].single)fleeting.push(event(f.boxes[j],j));
  }
  return {commercial:[...groups.values()].filter(g=>g.length>=2),fleeting};
 }
 // Exposure proxy uses only measured primary observations up to the displayed frame.
 // Span brackets first/last observations; gaps are unknown, not continuous dwell.
 function exposureAt(groups,t){if(!Number.isFinite(t))return [];const ranked=[];
  for(const g of groups){const prefix=g.filter(e=>e.time<=t+1e-9);if(prefix.length<2)continue;const first=prefix[0],last=prefix.at(-1);ranked.push({...last,span:last.time-first.time,samples:prefix.length,firstTime:first.time,observedSeconds:prefix.reduce((n,e)=>n+e.duration,0)});}
  // Keep the four most recently observed eligible hypotheses, then rank by span.
  return ranked.sort((a,b)=>b.time-a.time||a.chunk-b.chunk||a.epoch-b.epoch||a.track-b.track).slice(0,4).sort((a,b)=>b.span-a.span||b.samples-a.samples||b.time-a.time);
 }
 // History is deliberately not a statement that the old proposal is still visible.
 function recent(events,t){if(!Number.isFinite(t))return [];let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>1;if(events[m].time<=t+1e-9)lo=m+1;else hi=m;}return events.slice(Math.max(0,lo-4),lo);}
 function createView(doc){const $=id=>doc.getElementById(id);let data=null,events=null,lastSpeech=null,lastVisual=null;
  function resetText(message){$('baselineTicker').textContent=message;$('researchTicker').textContent=message;$('speechWindow').textContent='';lastSpeech=null;}
  function resetVision(message){for(const id of ['commercialTicker','fleetingTicker'])$(id).textContent=message;lastVisual=null;}
  function fail(){data=null;events=null;resetText('Speech evidence unavailable');resetVision('Visual ticker evidence unavailable');$('tickerState').textContent='Ticker evidence unavailable; original video and verified overlays remain independent.';}
  function load(d,p){data=validate(d,p);events=makeEvents(p,d);resetText('Awaiting recorded speech');resetVision('Awaiting presented frame');$('tickerState').textContent='Recorded review · block-level speech · exposure proxy and observation history';}
  function updateSpeech(t){if(!data)return;const w=speechAt(data,t);if(w===lastSpeech)return;lastSpeech=w;$('baselineTicker').textContent=w?w.baseline:'No retained speech window';$('researchTicker').textContent=w?w.research:'No retained speech window';$('speechWindow').textContent=w?String(w.start).padStart(2,'0')+'–'+String(w.end).padStart(2,'0')+' s source audio':'';}
  function tape(id,list,t){const holder=$(id);holder.replaceChildren();if(!list.length){holder.textContent='No observations yet';return;}
   for(const e of list){const item=doc.createElement('span'),label=doc.createElement('strong'),stamp=doc.createElement('small');item.className='detection-chip'+(Math.abs(e.time-t)<0.00075?' current':'');label.textContent='C'+(e.chunk+1)+' · E'+e.epoch;stamp.textContent=Number.isFinite(e.span)?e.span.toFixed(2)+' s span · '+e.samples+' obs. · last '+e.time.toFixed(2)+' s':e.time.toFixed(2)+' s'+(e.cutoff?' · partial':'');item.title='Chunk-local hypothesis; last observed '+e.time.toFixed(3)+' s; source ordinal '+e.ordinal+', proposal '+(e.index+1)+'; identity and commercial intent unresolved'+(Number.isFinite(e.span)?'; gaps unknown; measured picture time '+e.observedSeconds.toFixed(3)+' s':'');item.dataset.ordinal=String(e.ordinal);item.dataset.time=String(e.time);if(Number.isFinite(e.span)){item.dataset.span=String(e.span);item.dataset.samples=String(e.samples);item.dataset.firstTime=String(e.firstTime);}item.append(label,stamp);holder.append(item);}}
  function updateVision(t){if(!events)return;const a=exposureAt(events.commercial,t),b=recent(events.fleeting,t);const key=JSON.stringify([a.map(x=>[x.ordinal,x.index,Math.abs(x.time-t)<.00075]),b.map(x=>[x.ordinal,x.index,Math.abs(x.time-t)<.00075])]);if(key===lastVisual)return;lastVisual=key;tape('commercialTicker',a,t);tape('fleetingTicker',b,t);}
  return {load,fail,updateSpeech,updateVision,clearVision:()=>{if(events)resetVision('Awaiting presented frame');},clearSpeech:()=>{if(data)resetText('Seeking recorded speech');}};
 }
 return {SOURCE,MEDIA,COMPARISON,PCM,validate,speechAt,makeEvents,exposureAt,recent,createView};
});
