'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const F=require('../streaming-demo/focused-fighters/core.js'),{stageGenerated,hash}=require('./stage-generated-demo.cjs');
function fixture(count){
 const assets=new Map(),parts=Array.from({length:count},(_,i)=>{
  const bytes=Buffer.from('synthetic media '+i),h=hash(bytes);assets.set(h+'.mp4',bytes);
  const frame={ordinal:17+i,pts:9000,time_base:'1/90000',rgb_sha256:'a'.repeat(64),time_us:100000,duration_us:50000,boxes:[{quad:[[1,2],[20,2],[20,40],[1,40]],status:'measured',candidates:['d'.repeat(64)]}]};
  return {name:'part_'+String(i).padStart(6,'0')+'.ts',source_sha256:hash(Buffer.from('source '+i)),media_sha256:h,media_bytes:bytes.length,width:640,height:1280,duration_us:1000000+i*500000,playback_receipt_sha256:'b'.repeat(64),recognition_receipt_sha256:count===1?null:'c'.repeat(64),visual:count===1?null:{selected_count:2,mapped_count:1,frames:[frame]}};
 });
 return {doc:{schema:'hl-demo-generated-v1',session:'20261123T12000'+count+'_000000Z_fixture',creator:'fixture',source_manifest_sha256:'e'.repeat(64),processor_revision:'f'.repeat(64),inventory_receipt_sha256:'a'.repeat(64),publication_grant_sha256:'b'.repeat(64),speech:'unknown',commercial:'unknown',parts},assets};
}
function run(root){
 for(const n of [1,2]){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hl-demo-generated-'));
  try{
   const src=path.join(dir,'src'),dest=path.join(dir,'dest');fs.mkdirSync(src);fs.mkdirSync(dest);
   const {doc,assets}=fixture(n),raw=Buffer.from(JSON.stringify(doc));fs.writeFileSync(path.join(src,'manifest.json'),raw);
   for(const [k,b] of assets)fs.writeFileSync(path.join(src,k),b);
   fs.copyFileSync(path.join(root,'streaming-demo/focused-fighters/index.html'),path.join(dest,'index.html'));
   assert.throws(()=>stageGenerated(src,dest,'0'.repeat(64)),/manifest digest/);
   const [asset,bytes]=assets.entries().next().value;fs.writeFileSync(path.join(src,asset),Buffer.alloc(bytes.length));
   assert.throws(()=>stageGenerated(src,dest,hash(raw)),/asset digest/);assert(!fs.existsSync(path.join(dest,'generated')));fs.writeFileSync(path.join(src,asset),bytes);
   const m=stageGenerated(src,dest,hash(raw));assert.equal(m.parts.length,n);assert.equal(m.coverage.unknown,n===1?1:0);
   assert.equal(F.frameAt(m,0,.1),null);assert.equal(F.blockAt(m,0,.1),null);assert.equal(F.locateMedia(m,.5).part,0);
   if(n===2){assert.equal(F.locateMedia(m,1.1).part,1);assert.equal(F.picture(m,0,.1).ordinal,17);assert.equal(F.picture(m,0,.3),null);assert.equal(F.search(m,'cards','dddddddd').length,2);assert.equal(F.search(m,'picture','2:18').length,1);assert.equal(F.target(m,1,18).expected,.1);assert.equal(F.visualView(m,true).commercial.length,0);}
   else assert.equal(F.search(m,'picture','1:17').length,0);
   for(const mutate of [x=>x.parts[0].recognition_receipt_sha256='bad',x=>x.parts[0].source_sha256='bad',x=>x.parts[0].media_sha256='bad',x=>x.speech='verified',x=>x.parts[0].private='secret']){const x=structuredClone(doc);mutate(x);assert.throws(()=>F.generatedModel(x));}
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
 }
 console.log('MG030D_GENERATED_EXPORT_STAGING_PASS sources=2 unknown=1 swapped_asset=denied');
}
module.exports={run,fixture};
