'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const F=require('../streaming-demo/focused-fighters/core.js'),C=require('../streaming-demo/reveal/reveal-core.js');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function layoutSource(root){
 const ref=path.join(root,'streaming-demo/reveal-tickers'),dst=path.join(root,'streaming-demo/focused-fighters');
 const blob=b=>crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex');
 const strip=s=>s.replace(/\?release=[a-f0-9]{12}(?=["'])/g,'');
 const approved=strip(fs.readFileSync(path.join(ref,'index.html'),'utf8')).replace('<a class="back" href="../focused-fighters/">Full recording</a>','<a class="back" href="../../streaming-lab/nine-tickers-nov22/">Nine-ticker lab</a>');
 assert.equal(blob(Buffer.from(approved)),'9e6ca9db99de626494e42ea2206ded690e1d1dba','Pinned reference HTML');
 assert.equal(blob(fs.readFileSync(path.join(ref,'styles.css'))),'b86885ad3c54249585212428e611003e22238fca');assert.equal(blob(fs.readFileSync(path.join(root,'streaming-demo/nine-tickers/styles.css'))),'30277ee4d3b7f1196a5f63329ebb42b94587c680');
 const beforeFooter=s=>s.split('<footer class="foot">')[0];
 const expected=beforeFooter(approved).replace('<link rel="stylesheet" href="styles.css">','<link rel="stylesheet" href="../reveal-tickers/styles.css">').replace('<script src="tape-core.js" defer></script>','<script src="../reveal-tickers/tape-core.js" defer></script>\n<script src="core.js" defer></script>').replace('Original November 22 livestream excerpt','Original November 22 livestream recording').replace('00:39</span>','10:27</span>');
 const candidate=strip(fs.readFileSync(path.join(dst,'index.html'),'utf8'));
 assert.equal(beforeFooter(candidate),expected,'Default approved DOM must be byte-equivalent except exact source/clock/script substitutions');assert.equal((candidate.match(/<details class="notes/g)||[]).length,2);assert(!candidate.includes('style.css"'));assert(!candidate.includes('class="panel"'));assert(!candidate.includes('class="intro"'));
 console.log('FOCUSED_FIGHTERS_PINNED_LAYOUT_SOURCE_PASS');
}
function run(root){
 layoutSource(root);
 const buffers=Object.entries(F.ASSETS).map(([p,d])=>{const b=fs.readFileSync(path.join(root,p.slice(1)));assert.equal(sha(b),d,p);return b;});
 const [m,d,p,t,c,r,x]=buffers.slice(0,7).map(b=>JSON.parse(b));
 const v=F.model(m,d,p,t,c,r,x);
 for(const a of v.parts){const media=fs.readFileSync(path.join(root,a.url.slice(1)));assert.equal(media.length,a.bytes);assert.equal(sha(media),a.sha256);}
 assert.equal(v.totalFrames,10042710);assert.equal(v.clips.length,43);assert.equal(v.observations.size,302);
 // Exact part boundary and source-local PCM roundtrip, including nonzero first-part origin.
 for(const part of v.parts){for(const g of [part.offset,part.offset+part.sourceFrames-1]){const a=F.locate(v,g);assert.equal(a.part,part.index);assert(Math.abs(F.frameAt(v,a.part,a.time)-g)<=1);}}
 for(const clip of v.clips){assert.equal(F.blockAt(v,clip.part,clip.mediaStart).id,clip.id);assert.equal(clip.cells.length,3);}
 assert.equal(F.picture(v,0,p.frames[0].time),null);assert.equal(F.picture(v,2,p.frames[0].time),null);assert.equal(F.picture(v,1,p.frames[0].time).ordinal,p.frames[0].ordinal);assert.throws(()=>F.target(v,1,4),/Unavailable/);
 for(const f of v.frames){const a=F.target(v,1,f.ordinal);assert(C.contains(f,a.time));assert.equal(F.picture(v,1,a.expected).ordinal,f.ordinal);}
 assert.equal(v.clips[1].cells[0].repetition,true);assert.equal(v.clips[1].cells[0].available,false);assert.equal(v.clips[20].cells.filter(x=>x.available).length,0);
 const a=F.search(v,'cards','Clefairy');assert(a.length>0);assert(a.every(w=>w.part===1&&w.type==='visual'&&w.text.toLowerCase().includes('clefairy')));assert.equal(new Set(a.map(x=>x.id)).size,a.length);assert.deepEqual(F.search(v,'cards','zzzzzzzzzzzzzzzzzz'),[]);assert.throws(()=>F.search(v,'cards',''));
 const b=F.search(v,'speech','packs');assert(b.length>0);assert(b.every(w=>w.type==='speech'&&w.text.toLowerCase().includes('packs')));assert(!F.search(v,'speech','yeah').some(x=>x.id==='clip001'&&x.text.includes('Lane 1:')));
 const altered=structuredClone(d);altered.clips[21].startFrame++;assert.throws(()=>F.model(m,altered,p,t,c,r,x),/clock/);
 const wrong=structuredClone(m);wrong.parts[1].sourcePartSha256=wrong.parts[0].sourcePartSha256;assert.throws(()=>F.model(wrong,d,p,t,c,r,x),/Visual\/source join/);
 const altered2=structuredClone(d);altered2.lane10Status='COMPLETE';assert.throws(()=>F.model(m,altered2,p,t,c,r,x),/provenance/);
 const nb=fs.readFileSync(path.join(root,F.NATIVE_PATH.slice(1)));assert.equal(sha(nb),F.NATIVE_PIN);const native=JSON.parse(nb),e=F.nativeEvidence(v,d,native);assert.equal([...e.speech.values()].flat().length,17);assert.equal([...e.speech.values()].flat().filter(x=>x.protectedNegation).length,4);assert.equal(e.visual.size,3);assert.equal(F.informed(e,'clip022').text,'fishball carcow groudon');assert.equal(F.informed(e,'clip021').state,'candidate');assert.equal(F.informed(e,'clip023').state,'protected');assert.equal(F.informed(e,'clip024').state,'unavailable');assert.equal(F.informed(e,'clip008').state,'unavailable');assert.equal(e.speech.get('clip008')[0].text,'nice gengar i haven\'t seen this gengar for a while sheesh that is disgusting');
  assert(F.search(v,'cards','Groudon',e).some(r=>r.ordinal===528&&r.text.includes('Optical alternative: Groudon')));assert(F.search(v,'speech','gengar',e).some(r=>r.id==='clip008'&&r.text.includes('Native chat_only candidate: nice gengar')));assert(!F.search(v,'speech','below mile',e).some(r=>r.id==='clip023'&&r.text.includes('Native')));
 for(const mutate of [x=>x.speech[0].rawPcmSha256='0'.repeat(64),x=>x.speech[0].frames[0]++,x=>x.speech.find(r=>r.clip==='clip023').protectedNegation=false,x=>x.speech[0].baseline='altered',x=>x.speech[0].accepted=true,x=>x.speech.pop(),x=>x.visual[0].mediaTicks++,x=>x.visual[1].verifiedArtworkPublic=true,x=>x.visual[2].printedNameEvidence=null,x=>x.timeLocalChatVerified=true]){const z=structuredClone(native);mutate(z);assert.throws(()=>F.nativeEvidence(v,d,z));}console.log('FOCUSED_FIGHTERS_NATIVE_CANDIDATE_GATE '+JSON.stringify({native:17,protected:4,combinedAdmitted:2,combinedQuarantined:1,vision:3,automaticReplacement:false,artworkPublished:false}));
 const vb=fs.readFileSync(path.join(root,F.MULTIPART_PATH.slice(1))),sb=fs.readFileSync(path.join(root,F.SPEECH_PATH.slice(1)));assert.equal(sha(vb),F.MULTIPART_PIN);assert.equal(sha(sb),F.SPEECH_PIN);const visual=JSON.parse(vb),speech=JSON.parse(sb),mv=F.multipart(v,visual),ms=F.fullSpeech(mv,d,speech);assert.deepEqual([...mv.framesByPart.values()].map(a=>a.length),[575,909,37]);assert.equal(mv.references.size,85);assert.equal([...mv.references.values()].filter(x=>x.name).length,82);assert.equal(mv.unavailable,4);assert.equal(mv.observations.size,302);assert.equal(ms.size,43);assert.equal(F.selective(ms,'clip024'),"maybe it's your clubbing hoopa");assert.equal(F.selective(ms,'clip026'),'oh togekiss');assert.equal(F.selective(ms,'clip023'),d.clips[23].outputs['2'].text);assert.equal([...ms.values()].flatMap(x=>x.alternatives).length,61);
 for(const [part,frames] of mv.framesByPart)for(const f of frames){const t=F.target(mv,part,f.ordinal);assert.equal(t.part,part);assert.equal(F.picture(mv,part,t.expected),f);assert(C.contains(f,t.time));if(!f.boxes)assert.equal(F.inspect(mv,part,t.expected).observations,null);}
 for(const [part,ord] of [[0,6035],[1,4],[1,5963],[2,552]])assert.throws(()=>F.target(mv,part,ord),/Unavailable/);assert.equal(F.target(mv,0,0).expected,0);assert.notEqual(F.target(mv,1,0).expected,F.target(mv,2,0).expected);assert.equal(F.stepPicture(mv,0,mv.framesByPart.get(0).at(-1).time,1).part,1);assert.equal(F.stepPicture(mv,2,mv.framesByPart.get(2)[0].time,-1).part,1);
 assert(F.search(mv,'cards','Gengar V',e,ms).some(x=>x.part===0&&x.ordinal===2820));assert(F.search(mv,'cards','Hoopa',e,ms).some(x=>x.part===1&&x.ordinal>700));assert.equal(F.search(mv,'picture','3:0')[0].part,2);assert.deepEqual(F.search(mv,'picture','2:4'),[]);assert(!F.search(mv,'speech','kangkar',e,ms).some(x=>x.text.includes('Selectively informed candidate')));
 for(const mutate of [x=>x.parts[0].source=x.parts[1].source,x=>x.parts[0].rows[1][0]=0,x=>x.parts[0].rows[0][6]='bad',x=>x.parts[1].rows.find(r=>r[0]===4)[7]=3,x=>x.parts[1].rows.find(r=>r[0]===0)[8]++,x=>x.references[0][0]=2,x=>x.references.push(x.references[0])]){const z=structuredClone(visual);mutate(z);assert.throws(()=>F.multipart(v,z));}
 for(const mutate of [x=>x.rows[0].part=x.rows[42].part,x=>x.rows[24].pcm='0'.repeat(64),x=>x.rows[24].selected='m4_wrong_vision',x=>x.rows[23].alternatives[0][2]=false,x=>x.rows[23].selected='combined',x=>x.chatTimeAligned=true,x=>x.rows.pop()]){const z=structuredClone(speech);mutate(z);assert.throws(()=>F.fullSpeech(mv,d,z));}
 console.log('FOCUSED_FIGHTERS_MULTIPART_GATE '+JSON.stringify({parts:3,scheduled:1525,calibrated:1521,unavailable:4,referenceCandidates:85,named:82,nativeAlternatives:61,guardedInformed:4,protected:4,actualCallerNegatives:14}));
 console.log('FOCUSED_FIGHTERS_PUBLIC_SOURCE_GATE '+JSON.stringify({parts:3,sourceFrames:v.totalFrames,blocks:43,cells:129,visualObservations:302,sourcePictureTargets:191,quarantined:1,missingCells:3,publicOnly:true}));return v;
}
if(require.main===module)run(process.argv[2]||path.resolve(__dirname,'../.pages-build'));
module.exports={run};
