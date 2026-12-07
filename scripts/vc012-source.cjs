'use strict';
// VC012: bounded independent audit, only already-exposed Nov22 source.
// First 41 normalized float32 block digests independently decoded locally
// from exact original bitstream remux, full raw s16le source hashes matched.
// Decode the remaining third part here; no neural inference, no reserve.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),cp=require('node:child_process');
const F=require('../streaming-demo/focused-fighters/core.js');
const H=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=(p,d)=>{const b=fs.readFileSync(p.replace(/^\//,''));if(d)assert.equal(H(b),d,p);return JSON.parse(b)};
const [v,d,p,t,c,r,x]=Object.entries(F.ASSETS).slice(0,7).map(([p,h])=>read(p,h));
const model=F.model(v,d,p,t,c,r,x),mp=read(F.MULTIPART_PATH,F.MULTIPART_PIN),m=F.multipart(model,mp);
const sp=read(F.SPEECH_PATH,F.SPEECH_PIN),s=F.fullSpeech(m,d,sp),rv=read(F.REVIEW_PATH,F.REVIEW_PIN),review=F.optionalReview(m,d,s,rv),native=F.nativeEvidence(model,d,read(F.NATIVE_PATH,F.NATIVE_PIN)),rp=read(F.RETAINED_PICTURE_PATH,F.RETAINED_PICTURE_PIN),pr=F.retainedPictureEvidence(m,mp,c,rp);
const pins=["9dc34c7ec7ecb3c59261834d26db240052676c94776bdd4c59650a43eee6a159","9c9fb88f56ee6bfc74bf289dba92cb4600836920fa8692f48deac4a22c89bcbb","23bd9e280257b6bc82558b8aff131d9c5155eba444f464b89b2ca901089cd036","122c8370355d69d5ca485087dfcdf6c26978c01c7c9546435e33512785532857","f5a3d366bfeb9e4888334f72f1d5faf32c10278ebe83fdc2d401028d57d02220","4089838335cd6bcb57a07acb2a1e011e4d51a4143496be74e123728d7720671e","216e3a37910d8aa790bdc8c17aa4bd0b1269c1cc6526a52efda7e1a4390cf0bb","bc3abbb0403aa2de42d977c2a3730d2ab65836d4e350187efbd5e727a720d468","35e19e7dc2439aa551cab1f1f30b424fc8754063aafbd06bf4825659fac43fc7","4a6fb20a497f8fce148db9afdf2a442c702753ef12ec976d944ab7cd91b52025","5e20b546cb0a4e5dc42910b1c6ac445440dd3280d6fb5070b195ea6d8717281b","63a146a1458bc2875563b5bceafd1a8514d00e44110869dfefe8014dea274f21","3c46ce3337f8a4d704ef389b5b112535edec0235b2763329633fcdadf47f29f5","dbf85c3f46d3a225b18f7c062a5ad89bde2b19cb9cdbb94aad320d2fa422d923","5bbeb7a00f6cd569de4d78c1c300615ea08cdd4daeb24bed644d7b96a8580ca8","57cb8385818e3d720cf320bf5184de725648713d7f4a5d943b217fa39840fe3c","66761a1df9edd672fcc40544b105450390c26fb57c65b37058446b570f1c5ab0","0b574daee96e8637e6527d96a06d9b8a612f93ce18ce7ce1ad56c0d95fe778f2","efb3f025066b97883c1b388d3a2f6ff9082f58ac6827111045821b2f1389b451","75389f0a9a25e5b979934d00b034647b0c66f780e587d8dda2595e15bc0f4ad2","2acd97d57e2a15ecdcce4b65b219de34573eccd14d806a1dff6f581e9513389a","9f39f9e3a697d3f63c8025b9a120e3fcf07c2d6a5e9b164419fe6ebc7515b491","c7db863a6cb0eee6351836846190a602d854230e17fdb81923b6e7e1725d64bf","6d146470a63e10a48116cb952f9f4a2ffac71dcf088d7518d4a54ab8056f8e16","9823d22cbd9d2dbf5f16a0ba04d5416ac20140b02c8516f75ee9890c46497da3","3e4befcab633f4f88875190c8663efafa1ac7a4549f22914162fe6d8e78fda17","1ddca04ff18134004cec1806a576c297394db8c58f48296868f27ed5ec642837","36483335a279c64e175efea9438e991d9e52ef41d8d6995b2ef5e01b7ec543f5","4125962204ce3aae29ecab389600e860a9760b81fb1acbe23fb347248a989daf","746ec838cf037e3b481b0dd30490bb98eb5721ee0ff5cc9247e639038c3202e8","463ed7ae2681c80f71296b1eceed9a84daeb04627612e5d4ed293fc5ab5508a1","b29cd9d91e69f8c956221322e43803eccd6afb31d7bb32302b02d741faf2de44","16a9d2cbcadd9c29573c0cd7bd73020906c70363ade69ead2847c17298889e24","0a12ea810e0717220c744000c262473bbe9dc84d034d9d43788f71c2c987df0f","971c593746314b25da469f584b5deb1087425467ed0e67b15630261d6cb11a04","e3806b1507659e3f4da412ecec2745068751bb6a706d87c284124a631122bb67","6cd30f11ed079fb532dca80ff7c27ddd9331fc5f368803bc013ce4dadc9691ef","a8093ff198eba3e2f25ffe35bd6169b17b7b45bfe06a5610cd0dd5a88101ff4d","5223bc5b3a54a226b032d681803bb8654b7d8edc53724a02197cf36f9d40d35c","0830f49fcda3464022a937b0b5584fa7786e5721dfbc6b230190cb8ac07f867d","b69cfad0aeddba1908c6aab98bf8667ca4b77bfc85929cba1ccc0402c9e81eb5"];
assert.equal(pins.length,41);
for(let i=0;i<3;i++){const part=v.parts[i],b=fs.readFileSync('streaming-lab/nine-tickers-nov22/'+part.filename);assert.equal(H(b),part.sha256);assert.equal(b.length,part.bytes);}
const third=v.parts[2],flac='streaming-lab/nine-tickers-nov22/part-3.flac';
assert.equal(H(fs.readFileSync(flac)),'e3d8eda5eb16fb5c8089ddf5e7b17827f087b755053c7f75c08e753e7ae92cc6');
const pcm=cp.execFileSync('flac',['-d','-c','--force-raw-format','--endian=little','--sign=signed',flac],{maxBuffer:4*1024*1024});
assert.equal(H(pcm),third.sourcePcmSha256);assert.equal(pcm.length,third.sourceFrames*2);
for(const cl of d.clips.slice(41)){assert.equal(cl.sourcePart,third.part);const b=Buffer.alloc((cl.endFrame-cl.startFrame)*4);for(let n=cl.startFrame;n<cl.endFrame;n++)b.writeFloatLE(pcm.readInt16LE(n*2)/32768,(n-cl.startFrame)*4);pins.push(H(b));}
assert.equal(pins.length,43);
const rows=d.clips.map((cl,i)=>{
  const sr=sp.rows[i],rr=rv.rows[i],part=v.parts.find(y=>y.part===cl.sourcePart),a=cl.outputs;
  assert.equal(pins[i],a['2'].inputPcmSha256,cl.id);
  assert.equal(pins[i],a['1'].inputPcmSha256,cl.id);
  assert.equal(pins[i],sr.pcm,cl.id);assert.equal(sr.pcm,rr.pcm);
  assert.equal(sr.source,part.sourcePartSha256);assert.deepEqual(sr.frames,[cl.startFrame,cl.endFrame]);
  const eligible=o=>!o.skipReason&&!o.generationTokenLimitReached&&!!o.text.trim()&&!o.repeatWords;
  const historical=Object.entries(a).map(([lane,o])=>({lane,eligible:eligible(o),input_sha256:o.inputPcmSha256,context:o.prompt!==''}));
  const alt=sr.alternatives.map(q=>({condition:q[0],protected:q[2],wrong:q[3],eligible:!q[2]&&!q[3]&&!['parity_control','full_B_parity'].includes(q[0]),member:q[4]}));
  const matched=rr.matched.map(q=>({condition:q[0],member:q[4],input_match:q[3]===a['4'].inputPcmSha256,eligible:!q[5]&&!q[6]&&!q[7]&&q[0]!=='parity_probe'}));
  assert(matched.every(q=>q.input_match));
  const sel=sr.selected;if(sel)assert(alt.some(q=>q.condition===sel&&q.eligible));
  return {clip:cl.id,part:cl.sourcePart,frames:sr.frames,raw_pcm_sha256:pins[i],baseline_available:sr.available,historical,alternatives:alt,matched,display_equivalent:!!rr.equivalent,selected:sel,causal_context_eligible:false,acoustic_meaning_verified:false};
});
const totals={blocks:rows.length,raw_frames:rows.reduce((n,q)=>n+q.frames[1]-q.frames[0],0),matched_raw_input:rows.length,selected:rows.filter(q=>q.selected).length,available_raw_fallback:rows.filter(q=>!q.selected&&q.baseline_available).length,unavailable_raw_fallback:rows.filter(q=>!q.selected&&!q.baseline_available).length,alternatives:rows.flatMap(q=>q.alternatives).length,eligible_retrospective_alternatives:rows.flatMap(q=>q.alternatives).filter(x=>x.eligible).length,matched_gate_b:rows.flatMap(q=>q.matched).length,eligible_matched_gate_b:rows.flatMap(q=>q.matched).filter(x=>x.eligible).length,equivalents:rows.filter(q=>q.display_equivalent).length,causal_context_verified:0,acoustic_meaning_verified:0};
assert.equal(totals.raw_frames,10042710);assert.equal(totals.selected,4);assert.equal(totals.alternatives,61);assert.equal(totals.matched_gate_b,13);
let lower=null;
for(const row of pr.by.values()){
 if(row.ticks===null)continue;
 const matches=row.proposals.flatMap(o=>o.scopes.flatMap(s=>s.matches));if(!matches.length||matches.some(x=>x.rank===1))continue;
 for(const h of matches){
  const a=F.retainedPictureSearch(pr,h.name),b=F.contextSearch(m,h.name,native,s,review,pr);
  if(a.total<=100&&a.rows.some(z=>z.part===row.part&&z.ordinal===row.ordinal)&&!b.ranks.rows.some(z=>z.part===row.part&&z.ordinal===row.ordinal)){
   lower={name:h.name,part:row.part,ordinal:row.ordinal,ticks:row.ticks,ordinary:a.total,top:b.ranks.total,rank:h.rank};break;
  }
 }
 if(lower)break;
}
assert(lower);const out={schema:'vc012-source-eligibility-v1',source_manifest:v.originalManifestSha256,source_pcm_hashes:v.parts.map(y=>y.sourcePcmSha256),third_pcm_frames:third.sourceFrames,third_media_sha256:third.sha256,local_first_41:true,totals,coverage:pr.coverage,lower,rows};
fs.writeFileSync(process.env.RUNNER_TEMP+'/vc012-source.json',JSON.stringify(out));
console.log(JSON.stringify({schema:out.schema,totals,third_pcm_frames:out.third_pcm_frames,coverage:out.coverage,lower,production_ready:false}));
