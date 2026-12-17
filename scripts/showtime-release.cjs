'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const keep=[
  "showtime/index.html",
  "assets/human-laier-dark.svg",
  "showtime-20261216-v3/app.js",
  "showtime-20261216-v3/style.css",
  "showtime-20261216-v3/data.js",
  "nine-tickers/app.js",
  "nine-tickers/styles.css",
  "nine-tickers/comparison.json",
  "nine-tickers/video-manifest.json",
  "nine-tickers/commercial-180.mp4",
  "nine-tickers/commercial-preview.jpg"
];
const retired=['','manual-review','reveal','reveal-tickers','focused-fighters','nine-tickers','showtime-20261216','showtime-20261216-v2','showtime-20261216-v3'];
function stage(dest,checks,sha){
 assert.equal(path.basename(dest),'.pages-build');
 const dir=path.join(dest,'streaming-demo'),lab=path.join(dest,'streaming-lab/index.html');
 // The separate lab depends on the comparison. Embed it without a standalone route.
 const study=fs.readFileSync(path.join(dir,'nine-tickers/index.html'),'utf8')
 .replace('href="../"','href="/streaming-demo/showtime/" target="_top"')
 .replace('src="../assets/','src="/streaming-demo/assets/')
 .replace(/(href|src|poster)="(styles.css|app.js|commercial-preview.jpg)/g,'$1="/streaming-demo/nine-tickers/$2')
 .replaceAll('&','&amp;').replaceAll('"','&quot;');
 const html=fs.readFileSync(lab,'utf8')
 .replace('src="../streaming-demo/nine-tickers/"',()=> 'srcdoc="'+study+'"')
 .replace(/<a href="\.\.\/streaming-demo\/(manual-review|nine-tickers)\/"[^>]*>[^<]*<\/a>/g,'');
 assert(html.includes('srcdoc='));
 fs.writeFileSync(lab,html);
 const app=path.join(dir,'nine-tickers/app.js');
 fs.writeFileSync(app,fs.readFileSync(app,'utf8')
 .replaceAll('fetch("','fetch("/streaming-demo/nine-tickers/')
 .replace('video.src=m.filename','video.src="/streaming-demo/nine-tickers/"+m.filename')
 .replace('video.poster=m.poster','video.poster="/streaming-demo/nine-tickers/"+m.poster'));
 for(const rel of fs.readdirSync(dir,{recursive:true})){
   const file=path.join(dir,rel);
   if(fs.statSync(file).isFile()&&!keep.includes(rel.split(path.sep).join('/')))fs.unlinkSync(file);
 }
 for(const k of Object.keys(checks))if(k.startsWith('streaming-demo/'))delete checks[k];
 for(const k of ['streaming-lab/index.html',...keep.map(x=>'streaming-demo/'+x)]){
   const file=path.join(dest,k);
   checks[k]={sha256:sha(file),bytes:fs.statSync(file).size};
 }
}
module.exports={stage,keep,retired};
