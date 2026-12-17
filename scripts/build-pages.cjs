#!/usr/bin/env node
'use strict';
// Deterministic, allowlisted static Pages artifact. Keep source and CI files
// out of public output; preserve CNAME, .nojekyll and all existing site assets.
// Release identifiers are generated only in the artifact, never in Git.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const dest=path.join(root,'.pages-build');
const allow=['index.html','thanks.html','CNAME','.nojekyll','robots.txt','sitemap.xml',
  'assets','css','js','streaming-demo/showtime/index.html','showtime/index.html','contribute/index.html','contribute/session.html','contribute/app.js','contribute/style.css'];
const isTest=relative=>/(^|\/)(?:verify-[^/]+\.cjs|__source-chat-qa[^/]*|\.private|node_modules)(?:\/|$)/.test(relative);
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const checkoutSha=cp.execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
const releaseSha=(process.env.GITHUB_SHA||checkoutSha).trim();
assert.equal(releaseSha,checkoutSha,'Release must bind actual checked out commit');
const sourceCommittedAt=new Date(cp.execFileSync('git',['show','-s','--format=%cI',checkoutSha],{cwd:root,encoding:'utf8'}).trim()).toISOString();
assert.match(releaseSha,/^[0-9a-f]{40}$/);
if(fs.existsSync(dest))fs.rmSync(dest,{recursive:true,force:true});
fs.mkdirSync(dest,{recursive:true});
for(const entry of allow){
  const source=path.join(root,entry);
  if(!fs.existsSync(source))throw Error('Required site path missing: '+entry);
  fs.cpSync(source,path.join(dest,entry),{
    recursive:true,force:false,errorOnExist:true,dereference:false,
    filter:sourcePath=>{
      const relative=path.relative(root,sourcePath).split(path.sep).join('/');
      if(relative && isTest(relative))return false;
      if(fs.lstatSync(sourcePath).isSymbolicLink())
        throw Error('Pages artifact refuses symbolic links: '+relative);
      return true;
    }
  });
}
// Editorial previews have their own optional, strict runtime allowlist.
require('./stage-editorial-previews.cjs').stageEditorial(root,dest);
for(const page of ['contribute/index.html','contribute/session.html','index.html','thanks.html']){
  const filepath=path.join(dest,page);
  const html=fs.readFileSync(filepath,'utf8').replace(
    /\b(src|href)=(["'])([^"'?#]+?\.(?:js|css))(?:\?[^"'#]*)?\2/g,
    (whole,attr,quote,asset)=>{
      if(/^(?:https?:|\/\/|data:)/i.test(asset))return whole;
      return attr+'='+quote+asset+'?release='+releaseSha.slice(0,12)+quote;
    }
  );
  fs.writeFileSync(filepath,html);
}

const checks={};
for(const rel of fs.readdirSync(dest,{recursive:true})){
 const file=path.join(dest,rel);
 if(fs.statSync(file).isDirectory())continue;
 assert(!/\.(mp[34]|webm|mov|flac|wav|m4a|ts|m3u8|ogg|bin)$/i.test(rel),'Unexpected media '+rel);
 checks[rel]={sha256:sha(file),bytes:fs.statSync(file).size};
}
assert.equal(fs.readFileSync(path.join(dest,'CNAME'),'utf8').trim(),'humanlaier.com');
const manifest={schema:'hl-pages-release-v1',repository:'HumanLAIer/humanlaier-site-deploy',commit:releaseSha,domain:'humanlaier.com',sourceCommittedAt,assets:checks,content:require('./pages-release-content.cjs').inventory(dest)};
fs.writeFileSync(path.join(dest,'release.json'),JSON.stringify(manifest,null,2)+'\n');
