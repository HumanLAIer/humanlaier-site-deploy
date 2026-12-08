'use strict';
// Canonical content identity, not tar/ZIP metadata or wall-clock time.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto'), assert=require('node:assert/strict');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
function requireDigest(value,label){
 assert.match(value||'',/^[0-9a-f]{64}$/,label+' must be a full SHA256');
 return value;
}
function inventory(root){
 const rows=[],buffer=Buffer.allocUnsafe(1024*1024);
 function visit(dir,prefix){
  for(const entry of fs.readdirSync(dir).sort()){
   const rel=prefix?prefix+'/'+entry:entry;
   const p=path.join(dir,entry),st=fs.lstatSync(p);
   assert(!st.isSymbolicLink(),'Symbolic link in release: '+rel);
   if(st.isDirectory()){visit(p,rel);continue}
   assert(st.isFile(),'Nonregular release entry: '+rel);
   if(rel==='release.json')continue; // bind the complete manifest separately
   const h=crypto.createHash('sha256'),fd=fs.openSync(p,'r');let n=0;
   try{for(let k;(k=fs.readSync(fd,buffer,0,buffer.length,null))>0;){h.update(buffer.subarray(0,k));n+=k;}}
   finally{fs.closeSync(fd)}
   assert.equal(n,st.size,'Release file changed while read: '+rel);
   rows.push([rel,n,h.digest('hex')]);
  }
 }
 assert(fs.lstatSync(root).isDirectory(),'Release root must be a directory');
 visit(root,'');rows.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 assert(rows.length>0,'Empty release inventory');
 return {schema:'hl-pages-content-v1',sha256:digest(JSON.stringify(rows)),files:rows.length,bytes:rows.reduce((n,r)=>n+r[1],0)};
}
function inspect(root,commit){
 assert.match(commit||'',/^[0-9a-f]{40}$/,'Exact checkout commit required');
 const bytes=fs.readFileSync(path.join(root,'release.json')),m=JSON.parse(bytes);
 assert.equal(m.schema,'hl-pages-release-v1');assert.equal(m.commit,commit);
 const content=inventory(root);
 assert.deepEqual(m.content,content,'Staged content differs from release manifest');
 return {commit,content_sha256:content.sha256,manifest_sha256:digest(bytes),files:content.files,bytes:content.bytes};
}
function compare(actual,expected){
 for(const field of ['content_sha256','manifest_sha256']){
  requireDigest(expected[field],'Expected '+field);requireDigest(actual[field],'Actual '+field);
  assert.equal(actual[field],expected[field],'Tested and packaged '+field+' differ');
 }
}
function verifyManifest(bytes,expected){assert.equal(digest(bytes),requireDigest(expected,'Expected public manifest SHA256'),'Public release manifest differs from packaged bytes')}
function main(argv){
 const [mode,root]=argv;
 if(mode==='inspect'){
  const proof=inspect(root,process.env.GITHUB_SHA);
  console.log('PAGES_CONTENT_PROOF '+JSON.stringify(proof));
  if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'content_sha256='+proof.content_sha256+'\nmanifest_sha256='+proof.manifest_sha256+'\n');
 }else if(mode==='compare'){
  const [actualContent,actualManifest,expectedContent,expectedManifest]=argv.slice(1);
  compare({content_sha256:actualContent,manifest_sha256:actualManifest},{content_sha256:expectedContent,manifest_sha256:expectedManifest});
  console.log('PAGES_TESTED_CONTENT_MATCH '+JSON.stringify({content_sha256:actualContent,manifest_sha256:actualManifest}));
 }else throw Error('Expected inspect ROOT or compare CONTENT MANIFEST EXPECTED_CONTENT EXPECTED_MANIFEST');
}
if(require.main===module)main(process.argv.slice(2));
module.exports={inventory,inspect,compare,verifyManifest};
