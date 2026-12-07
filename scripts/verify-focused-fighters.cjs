'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const F=require('../streaming-demo/focused-fighters/core.js'),C=require('../streaming-demo/reveal/reveal-core.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function run(root){
 const buffers=Object.entries(F.ASSETS).map(([p,d])=>{const b=fs.readFileSync(path.join(root,p.slice(1)));assert.equal(sha(b),d,p);return b;});
 const [m,d,p,t,c,r,x]=buffers.slice(0,7).map(b=>JSON.parse(b));
 const v=F.model(m,d,p,t,c,r,x);
 for(const a of v.parts){const media=fs.readFileSync(path.join(root,a.url.slice(1)));assert.equal(media.length,a.bytes);assert.equal(sha(media),a.sha256);}
 assert.equal(v.totalFrames,10042710);assert.equal(v.clips.length,43);assert.equal(v.observations.size,302);
 // Exact part boundary and source-local PCM roundtrip, including nonzero first-part origin.
 for(const part of v.parts){for(const g of [part.offset,part.offset+part.sourceFrames-1]){const a=F.locate(v,g);assert.equal(a.part,part.index);assert(Math.abs(F.frameAt(v,a.part,a.time)-g)<=1);}}
 for(const clip of v.clips){assert.equal(F.blockAt(v,clip.part,clip.mediaStart).id,clip.id);assert.equal(clip.cells.length,3);}
 assert.equal(F.picture(v,0,p.frames[0].time),null);assert.equal(F.picture(v,2,p.frames[0].time),null);assert.equal(F.picture(v,1,p.frames[0].time).ordinal,p.frames[0].ordinal);assert.throws(()=>F.target(v,4),/Unavailable/);
 for(const f of v.frames){const a=F.target(v,f.ordinal);assert(C.contains(f,a.time));assert.equal(F.picture(v,1,a.expected).ordinal,f.ordinal);}
 assert.equal(v.clips[1].cells[0].repetition,true);assert.equal(v.clips[1].cells[0].available,false);assert.equal(v.clips[20].cells.filter(x=>x.available).length,0);
 const a=F.search(v,'cards','Clefairy');assert(a.length>0);assert(a.every(w=>w.part===1&&w.type==='visual'&&w.text.toLowerCase().includes('clefairy')));assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.deepEqual(F.search(v,'cards','zzzzzzzzzzzzzzzzzz'),[]);assert.throws(()=>F.search(v,'cards',''));
 const b=F.search(v,'speech','packs');assert(b.length>0);assert(b.every(w=>w.type==='speech'&&w.text.toLowerCase().includes('packs')));assert(!F.search(v,'speech','yeah').some(x=>x.id==='clip001'&&x.text.includes('Lane 1:')));
 const altered=structuredClone(d);altered.clips[21].startFrame++;assert.throws(()=>F.model(m,altered,p,t,c,r,x),/clock/);
 const wrong=structuredClone(m);wrong.parts[1].sourcePartSha256=wrong.parts[0].sourcePartSha256;assert.throws(()=>F.model(wrong,d,p,t,c,r,x),/Visual\/source join/);
 const altered2=structuredClone(d);altered2.lane10Status='COMPLETE';assert.throws(()=>F.model(m,altered2,p,t,c,r,x),/provenance/);
 console.log('FOCUSED_FIGHTERS_PUBLIC_SOURCE_GATE '+JSON.stringify({parts:3,sourceFrames:v.totalFrames,blocks:43,cells:129,visualObservations:302,sourcePictureTargets:191,quarantined:1,missingCells:3,publicOnly:true}));return v;
}
if(require.main===module)run(process.argv[2]||path.resolve(__dirname,'../.pages-build'));
module.exports={run};
