'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
const C=require('./pages-release-content.cjs'),commit='a'.repeat(40);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hl-pages-content-'));
const a=path.join(tmp,'a'),b=path.join(tmp,'b');
function stage(dir,reverse=false){
 fs.mkdirSync(dir);fs.mkdirSync(path.join(dir,'nested'));
 for(const [name,data] of (reverse?[['nested/z.bin','original'],['.nojekyll',''],['index.html','page']]:[['index.html','page'],['.nojekyll',''],['nested/z.bin','original']]))fs.writeFileSync(path.join(dir,name),data);
 seal(dir);
}
function seal(dir){fs.writeFileSync(path.join(dir,'release.json'),JSON.stringify({schema:'hl-pages-release-v1',commit,sourceCommittedAt:'2026-12-08T00:00:00.000Z',content:C.inventory(dir)})+'\n')}
function cli(args,ok){
 const z=cp.spawnSync(process.execPath,[path.join(__dirname,'pages-release-content.cjs'),...args],{env:{...process.env,GITHUB_SHA:commit,GITHUB_OUTPUT:''},encoding:'utf8'});
 assert.ifError(z.error);assert.equal(z.status===0,ok,z.stdout+z.stderr);return z.stdout;
}
try{
 stage(a);stage(b,true);
 const x=C.inspect(a,commit),y=C.inspect(b,commit);C.compare(x,y);
 assert.equal(x.files,3);assert.equal(x.bytes,12);
 cli(['inspect',a],true);cli(['compare',x.content_sha256,x.manifest_sha256,y.content_sha256,y.manifest_sha256],true);
 // A correct SHA label alone cannot conceal modified, added or missing files.
 fs.writeFileSync(path.join(b,'nested/z.bin'),'modified');cli(['inspect',b],false);
 seal(b);const changed=C.inspect(b,commit);
 cli(['compare',changed.content_sha256,changed.manifest_sha256,x.content_sha256,x.manifest_sha256],false);
 fs.writeFileSync(path.join(b,'nested/z.bin'),'original');seal(b);
 fs.writeFileSync(path.join(b,'untracked.txt'),'extra');cli(['inspect',b],false);fs.unlinkSync(path.join(b,'untracked.txt'));
 fs.unlinkSync(path.join(b,'.nojekyll'));cli(['inspect',b],false);fs.writeFileSync(path.join(b,'.nojekyll'),'');
 fs.symlinkSync('index.html',path.join(b,'link'));cli(['inspect',b],false);fs.unlinkSync(path.join(b,'link'));
 assert.throws(()=>C.inspect(b,'b'.repeat(40)));
 cli(['compare',x.content_sha256,x.manifest_sha256,'',x.manifest_sha256],false);
 // Same content with different manifest metadata must not pass package/public binding.
 const m=JSON.parse(fs.readFileSync(path.join(b,'release.json')));m.sourceCommittedAt='2026-12-08T00:00:01.000Z';fs.writeFileSync(path.join(b,'release.json'),JSON.stringify(m)+'\n');
 const z=C.inspect(b,commit);assert.equal(z.content_sha256,x.content_sha256);
 cli(['compare',z.content_sha256,z.manifest_sha256,x.content_sha256,x.manifest_sha256],false);
 C.verifyManifest(fs.readFileSync(path.join(a,'release.json')),x.manifest_sha256);
 assert.throws(()=>C.verifyManifest(fs.readFileSync(path.join(b,'release.json')),x.manifest_sha256));
 assert.throws(()=>C.verifyManifest(fs.readFileSync(path.join(a,'release.json')),''));
 console.log('PAGES_CONTENT_ACTUAL_CLI_NEGATIVE_POSITIVE_PASS');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
