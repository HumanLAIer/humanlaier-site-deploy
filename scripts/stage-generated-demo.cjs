'use strict';
// Staging helper only: qualified release caller must recheck current rights and
// supply independently authorized manifest pin. No automatic deploy.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const F=require('../streaming-demo/focused-fighters/core.js');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function stageGenerated(source,dest,pin){
 const raw=fs.readFileSync(path.join(source,'manifest.json'));if(raw.length>64*1024*1024||hash(raw)!==pin)throw Error('Generated manifest digest mismatch');
 const doc=JSON.parse(raw),m=F.generatedModel(doc),expected=new Map(m.parts.map(p=>[p.mediaSha256+'.mp4',p.bytes]));
 const names=fs.readdirSync(source);if(names.length!==expected.size+1||names.some(n=>n!=='manifest.json'&&!expected.has(n)))throw Error('Generated asset roster mismatch');
 for(const [n,size] of expected){const f=path.join(source,n),st=fs.lstatSync(f);if(!st.isFile()||st.size!==size||hash(fs.readFileSync(f))!==n.slice(0,-4))throw Error('Generated asset digest mismatch');}
 const htmlPath=path.join(dest,'index.html'),html=fs.readFileSync(htmlPath,'utf8');
 if(!html.includes('</head>')||html.includes('hl-generated-demo'))throw Error('Generated template marker mismatch');
 const out=path.join(dest,'generated');fs.mkdirSync(out);fs.writeFileSync(path.join(out,'manifest.json'),raw);
 for(const n of expected.keys())fs.copyFileSync(path.join(source,n),path.join(out,n));
 fs.writeFileSync(htmlPath,html.replace('</head>','<meta name="hl-generated-demo" content="'+pin+'">\n</head>'));
 return m;
}
module.exports={stageGenerated,hash};
