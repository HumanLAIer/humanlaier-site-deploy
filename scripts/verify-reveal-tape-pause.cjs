'use strict';
// Incident 47314033764: execute the actual app.js and tape offset math with a
// faithful queued HTML media event boundary. Real Chrome remains a separate gate.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const dir=path.resolve(__dirname,'../streaming-demo/reveal-tickers');
const actual=path.join(dir,'app.js');
const app=process.argv[2]||actual;
const lanes=['baselineTape','researchTape','commercialTape','fleetingTape'];
class Node {
 constructor(){this.listeners=new Map();this.style={};this.dataset={};this.children=[];this.textContent='';this.checked=true;this.clientWidth=500;this.attrs={};}
 addEventListener(n,f,o){const a=this.listeners.get(n)||[];a.push({f,once:o?.once});this.listeners.set(n,a);}
 async emit(n){for(const x of [...(this.listeners.get(n)||[])]){if(x.once)this.listeners.set(n,this.listeners.get(n).filter(y=>y!==x));await x.f({target:this});}}
 append(...a){for(const n of a){n.parentElement=this;this.children.push(n);}}
 replaceChildren(...a){this.children=[];this.append(...a);}
 setAttribute(k,v){this.attrs[k]=String(v);}
 getBoundingClientRect(){const i=this.parentElement?.children.indexOf(this)||0;return {left:120*i,width:120};}
}
async function setup(){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};for(const id of lanes)new Node().append(get(id));
 const v=get('video'),queue=[],rafs=new Map();let rafId=0,frameCb=null;
 Object.assign(v,{currentTime:0,paused:true,seeking:false,ended:false,duration:50,readyState:1,videoWidth:640,videoHeight:1280,playbackRate:1,muted:true});
 // pause() sets the flag and commits the official position before queued
 // timeupdate/pause events, per WHATWG media internal pause steps.
 v.pause=()=>{if(v.paused)return;v.paused=true;v.currentTime+=.047;queue.push('timeupdate','pause');};
 v.play=async()=>{v.paused=false;queue.push('play');};
 v.requestVideoFrameCallback=f=>{assert(!frameCb,'Only one outstanding frame callback');frameCb=f;return 1;};v.cancelVideoFrameCallback=()=>{frameCb=null;};
 const frames=[1,5,9,13,21,29,39].map((time,i)=>({ordinal:i,chunk:0,time,duration:.05,boxes:[]}));const p={start:1,end:39.05,frames};
 const speech=[0,15,30].map((start,i)=>({id:'s'+i,start,end:start+15,baseline:'baseline '+i,research:'research '+i}));
 const label=['a',1,'Fixture card','1','english/test','card','english','Fixture','single_declared_direct_print'];
 const events=frames.slice(0,5).map(f=>({ordinal:f.ordinal,index:0,time:f.time,thumb:f.ordinal,labels:[label,label],agree:true}));
 const model={speech,commercial:events,fleeting:events,thumbs:{cols:16,w:48,h:68}};
 const C={MEDIA:'/video',TOL:.00075,validate:x=>x,seekTarget:f=>f.time+.002,exactFrame:(fs,t)=>fs.find(f=>Math.abs(f.time-t)<.00075)||null,contains:(f,t)=>!!f&&t>=f.time&&t<f.time+f.duration,visibleBoxes:()=>[]};
 const T={speechAt:(d,t)=>d.speech.find(w=>w.start<=t&&t<w.end)};
 const doc={currentScript:{src:'https://example.invalid/app.js'},getElementById:get,createElement:()=>new Node(),createElementNS:()=>new Node()};
 const sandbox={URL,TextDecoder,crypto:crypto.webcrypto,document:doc,location:{href:'https://example.invalid/'},requestAnimationFrame:f=>{rafs.set(++rafId,f);return rafId;},cancelAnimationFrame:id=>rafs.delete(id),fetch:async url=>({ok:true,arrayBuffer:async()=>Buffer.from(JSON.stringify(url.pathname.endsWith('projection.json')?p:{}))}),HLRevealCore:C,HLRevealTickers:T,addEventListener(){}};sandbox.window=sandbox;
 const ctx=vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(dir,'tape-core.js'),'utf8'),ctx);
 for(const e of events){e.role='P';e.single=true;e.history=[{...e}];e.nomination=sandbox.HLRevealTape.summarizeNominations(e.history);}
 // Only the evidence-admission boundary is stubbed; the real offsetAt,
 // group/visibility functions, UI controller and event handlers execute.
 sandbox.HLRevealTape={...sandbox.HLRevealTape,PIN:crypto.createHash('sha256').update('{}').digest('hex'),ROLE_PIN:crypto.createHash('sha256').update('{}').digest('hex'),CONTINUITY_PIN:crypto.createHash('sha256').update('{}').digest('hex'),withPresentations:(p,d,c,m)=>({...m,focus:m.attention}),makeModel:()=>model,withRoles:()=>({...model,attention:{commercial:events,fleeting:events},raw:{commercial:events,fleeting:events},roleFor:()=> 'P'})};
 vm.runInContext(fs.readFileSync(app,'utf8'),ctx,{filename:app});
 for(let i=0;i<50&&get('mapped').textContent!==frames.length;i++){await new Promise(r=>setTimeout(r,1));}
 assert.equal(get('mapped').textContent,frames.length,'Actual app boot: '+get('audioStatus').textContent);
 function present(t){assert(frameCb,'Missing actual frame callback');const cb=frameCb;frameCb=null;cb(0,{mediaTime:t,width:640,height:1280});}
 async function drain(){while(queue.length)await v.emit(queue.shift());}
 function tick(){const entries=[...rafs.entries()];for(const [id,f] of entries){rafs.delete(id);f(0);}}
 const transforms=()=>lanes.map(id=>get(id).style.transform);
 async function seek(f){get('seek').value=String(C.seekTarget(f));await get('seek').emit('input');v.seeking=true;await v.emit('seeking');present(f.time);v.seeking=false;await v.emit('seeked');assert.equal(get('frameState').textContent,'Observed frame '+f.ordinal);await drain();}
 async function start(){await get('play').emit('click');await drain();assert(!v.paused);}
 async function advance(t,frame=t){v.currentTime=t;present(frame);tick();}
 function expected(t,frame=t){return [speech,speech,events,events].map((a,i)=>{const items=a.map((e,j)=>({time:i<2?e.start:e.time,x:j*120,width:120}));return 'translate3d('+(120-sandbox.HLRevealTape.offsetAt(items,i<2?t:frame,i<2?45:p.end)).toFixed(3)+'px,0,0)';});}
 return {v,get,queue,rafs,p,frames,transforms,expected,seek,start,advance,present,drain,tick};
}
async function run(){
 const names=['pause-click-commits-before-media-events','late-callbacks-do-not-move-paused-tapes','paused-backward-seek-and-resume-rebase-clock','incident-215-stalled-presented-clock','incident-47727013916-distinct-late-presented-frame'];const passed=[];
 const h=await setup();await h.seek(h.frames[1]);await h.start();await h.advance(6,5);const before=h.transforms();assert.deepEqual(before,h.expected(6,5));
 await h.get('play').emit('click');assert(h.v.paused);assert.deepEqual(h.queue,['timeupdate','pause'],'Media events deliberately still queued');const held=h.transforms();
 assert.deepEqual(held,h.expected(h.v.currentTime,5),'Incident 47314033764: pause commits official audio and holds last displayed picture');assert(held.slice(0,2).every((x,i)=>x!==before[i]));assert.deepEqual(held.slice(2),before.slice(2));assert.equal(h.get('play').textContent,'Play');assert.equal(h.rafs.size,0);passed.push(names[0]);
 await h.drain();h.tick();h.present(5);await h.v.emit('timeupdate');await h.v.emit('volumechange');assert.deepEqual(h.transforms(),held,'Delayed media/frame callbacks may not move the paused tapes');assert.equal(h.rafs.size,0);passed.push(names[1]);
 await h.seek(h.frames[4]);assert.deepEqual(h.transforms(),h.expected(h.v.currentTime,h.frames[4].time));await h.seek(h.frames[1]);assert.deepEqual(h.transforms(),h.expected(h.v.currentTime,h.frames[1].time));await h.start();await h.advance(8,5);assert.deepEqual(h.transforms(),h.expected(8,5));assert(h.transforms().slice(0,2).every((x,i)=>x!==held[i]));passed.push(names[2]);const stall=h.transforms();h.v.currentTime=12;h.tick();assert.deepEqual(h.transforms().slice(2),stall.slice(2),'Visual lanes do not chase advancing transport while picture stalls');h.present(9);assert.deepEqual(h.transforms(),h.expected(12,9));passed.push(names[3]);
 // A distinct compositor callback after pause is not the same-time callback above.
 await h.get('play').emit('click');const paused=h.transforms();await h.drain();h.present(9.05);assert.equal(h.get('frameState').textContent,'Between measured observations','Overlay still follows actual picture');assert.deepEqual(h.transforms(),paused,'Incident 47727013916: distinct late compositor callback must not pan paused tapes');await h.seek(h.frames[1]);assert.deepEqual(h.transforms(),h.expected(h.v.currentTime,5));await h.start();await h.advance(6,5.05);assert.deepEqual(h.transforms(),h.expected(6,5.05));passed.push(names[4]);
 assert.deepEqual(passed,names);for(const n of passed)console.log('REVEAL_TAPE_PAUSE_TEST_PASS '+n);console.log('REVEAL_TAPE_PAUSE_REQUIRED_ROSTER_PASS '+JSON.stringify({required:names,passed}));
}
run().catch(e=>{console.error(e);process.exitCode=1;});
