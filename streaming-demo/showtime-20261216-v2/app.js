'use strict';
(async()=>{
const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const svg=(tag,attrs,txt)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt!=null)n.textContent=txt;return n};
const icons={
play:'M6 4L20 12L6 20Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',
sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',muted:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6l-6 6',
back:'M4 8A9 9 0 1 1 3 15M4 3v5h5M8 11h1v5M13 11h3v5h-3z',forward:'M20 8A9 9 0 1 0 21 15M20 3v5h-5M8 11h1v5M13 11h3v5h-3z',
chat:'M3 4h18v13H9l-6 4zM7 9h10M7 13h6',card:'M7 3h13v16H7zM3 7v15h13M10 7h7M10 15h4',
nodes:'M7 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M22 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M15 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 6h10M6 8l5 7m2 0 5-7',
scan:'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 12h10',expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
steps:'M3 5h3v3H3zM3 16h3v3H3zM11 6h10M11 12h10M11 18h10',close:'M5 5l14 14M19 5L5 19',
search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l6 6',
layout:'M2 4h20v16H2zM10 4v16M10 12h12',pulse:'M2 12h5l3-8 4 16 3-8h5',more:'M5 12h.1M12 12h.1M19 12h.1'
};
function icon(name){const n=svg('svg',{viewBox:'0 0 24 24',class:'icon','aria-hidden':true});n.append(svg('path',{d:icons[name],'stroke-width':name==='more'?3.2:1.8}));return n}
all('[data-icon]').forEach(e=>e.prepend(icon(e.dataset.icon)));
const button=(label,fn,cls)=>{const b=el('button',cls,label);b.onclick=fn;return b},clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
const stamp=t=>Number.isFinite(t)?[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':'):'';
// Browsers truncate rational PTS to microseconds. Seek just inside the sampled
// frame so that an exact boundary cannot resolve back onto the previous card.
const timeOf=r=>{
 const t=r.detail?.seekSeconds??r.start;
 return ['card','scene'].includes(r.kind)&&r.end>r.start?Math.max(t,r.start+Math.min(.002,(r.end-r.start)/2)):t
};
let noticeTimer;
function notify(t){$('notice').textContent=t;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,2400)}
const data=window.SHOWTIME_DATA||await window.loadPublishedReplay();
const {duration,media}=data,parts=media.parts, v=$('video'),range=$('seek');
$('title').textContent=media.title||'Stream replay';document.title=media.title+' · REVEAL | Human LAIer';
range.max=duration;$('endClock').textContent=stamp(duration);
let current=0,part=-1,wantPlay=false,loading=false,serial=0,pending=0,frameID=0,scrubbing=null;
let chat=[],cards=[],allCards=[],comments=[],speech=[],signals=[],tour=[],layer='',raw=false,mode='chat',drawing='',previousCard,previousChat,byId,boxes,rows,graphItems=[],scope,matchRows=[],activeSignal;
const mediaCache=new Map();
async function mediaUrl(p){
 if(!p.chunks?.length)return p.src;
 if(!mediaCache.has(p.src))mediaCache.set(p.src,(async()=>{
 const bytes=await Promise.all(p.chunks.map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('Recording unavailable');return r.arrayBuffer()}));
 const b=new Blob(bytes,{type:'video/mp4'});const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await b.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
 if(sha!==p.mediaSha256||b.size!==p.bytes)throw Error('Recording integrity check failed');return URL.createObjectURL(b)
 })().catch(e=>{mediaCache.delete(p.src);throw e}));
 return mediaCache.get(p.src)
}
const playState=()=>{const play=$('play');play.replaceChildren(icon(v.paused?'play':'pause'));play.setAttribute('aria-label',v.paused?'Play':'Pause')};
function play(){wantPlay=true;if(!loading)v.play().catch(e=>{if(e.name!=='AbortError'){wantPlay=false;notify('Press play to resume')}})}
function toggle(){if(v.paused){if(current>=duration-.03)seek(0);play()}else{wantPlay=false;v.pause()}}
function error(msg){$('noMedia').hidden=false;$('noMedia').textContent=msg;loading=false;wantPlay=false;part=-1;$('play').disabled=true}
async function change(i){
 const ticket=++serial;loading=true;part=i;v.pause();$('play').disabled=true;$('noMedia').hidden=false;$('noMedia').textContent='Loading recording…';$('overlay').replaceChildren();drawing='';
 try{const url=await mediaUrl(parts[i]);if(ticket!==serial)return;v.src=url;v.load()}catch(e){if(ticket===serial)error(e.message)}
}
let scrollTimer;
function seek(t,sourcePane=null){
 clearTimeout(scrollTimer);scrubbing=sourcePane;
 if(!Number.isFinite(t))return; current=clamp(t,0,duration-.001);
 const i=parts.findIndex(p=>p.start<=current&&current<p.end);if(i<0)return;
 pending=current-parts[i].start+(parts[i].origin||0);
 if(i!==part)change(i);else if(!loading)v.currentTime=pending;
 sync(true);scrubbing=null
}
v.onloadedmetadata=()=>{if(part<0)return;v.currentTime=clamp(pending,0,v.duration-.001);v.playbackRate=+$('speed').value;loading=false;
 document.documentElement.style.setProperty('--ratio',v.videoWidth/v.videoHeight);$('overlay').setAttribute('viewBox','0 0 '+v.videoWidth+' '+v.videoHeight);
 $('play').disabled=false;if(wantPlay)play()};
v.onloadeddata=()=>{$('noMedia').hidden=true;overlay()};
v.addEventListener('seeked',()=>{
 const r=cards.find(x=>x.detail?.singleFrame&&!x.image&&current>=x.start&&current<x.end);
 if(r&&r.node?.firstChild.tagName!=='CANVAS')capture(r,true);
});
v.onerror=()=>error('Recording unavailable. Select a moment to retry.');
v.onended=()=>{if(part+1<parts.length){wantPlay=true;seek(parts[part+1].start)}else{wantPlay=false;current=duration;sync(true);playState()}};
function tick(){if(loading||part<0||v.seeking)return;const p=parts[part];const t=clamp(p.start+v.currentTime-(p.origin||0),p.start,p.end);if(Math.abs(t-current)>.000002)current=t;sync(false)}
v.ontimeupdate=tick;v.onseeked=()=>{tick();if(!loading)$('noMedia').hidden=true};
function animate(){if(!v.paused&&!v.ended){tick();frameID=requestAnimationFrame(animate)}}
v.onplay=()=>{playState();cancelAnimationFrame(frameID);animate()};v.onpause=()=>{playState();cancelAnimationFrame(frameID)};
$('play').onclick=v.onclick=toggle;
$('back10').onclick=()=>seek(current-10);$('forward10').onclick=()=>seek(current+10);
$('speed').onchange=()=>v.playbackRate=+$('speed').value;range.oninput=()=>seek(+range.value);
$('mute').onclick=()=>{v.muted=!v.muted;$('mute').replaceChildren(icon(v.muted?'muted':'sound'));$('mute').setAttribute('aria-label',v.muted?'Unmute':'Mute')};
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if($('screen').requestFullscreen)await $('screen').requestFullscreen();else v.webkitEnterFullscreen()}catch{notify('Fullscreen is unavailable in this browser')}};
v.onkeydown=e=>{if(e.key===' '){e.preventDefault();toggle()}else if(e.key==='ArrowLeft')seek(current-5);else if(e.key==='ArrowRight')seek(current+5)};
$('master').onclick=()=>{const hide=!$('overlay').hidden&&$('master').getAttribute('aria-pressed')==='true';$('master').setAttribute('aria-pressed',String(!hide));$('overlay').toggleAttribute('hidden',hide);drawing='';overlay()};
function overlay(){
 const root=$('overlay');if(!v.videoWidth||loading||root.hasAttribute('hidden'))return;
 const w=v.videoWidth,h=v.videoHeight,selected=allCards.filter(r=>current>=r.start&&current<r.end&&boxes[r.id]?.length);
 const key=selected.length?selected.map(r=>r.id).join('/')+'-'+Math.floor(current*40):'';
 if(key===drawing)return;drawing=key;root.replaceChildren();
 for(const item of selected){
 const arr=boxes[item.id],next=arr.findIndex(s=>s[0]>current);
 const a=arr[next<0?arr.length-1:Math.max(0,next-1)],b=arr[next<0?arr.length-1:next];
 if(Math.min(Math.abs(current-a[0]),Math.abs(current-b[0]))>.25)continue;
 const f=b[0]===a[0]?0:clamp((current-a[0])/(b[0]-a[0]),0,1);
 const [x,y,width,height]=a.slice(1).map((n,i)=>(n+(b[i+1]-n)*f)*(i%2?h:w));
 const title=item.title,fs=Math.min(w*.042,w*1.45/(title.length+1)),tw=Math.min(w,fs*(1.1+title.length*.59)),th=fs*1.55,tx=clamp(x,0,w-tw),ty=clamp(y-th,0,h-th);
 for(const [stroke,size] of [['#002147',6],['#b9edff',3]])root.append(svg('rect',{x,y,width,height,rx:5,fill:'none',stroke,'stroke-width':size}));
 root.append(svg('rect',{x:tx,y:ty,width:tw,height:th,rx:4,fill:'#002147'}),svg('text',{x:tx+fs*.45,y:ty+fs*1.09,'font-size':fs,'font-weight':600,fill:'#fff'},title))
 }
}
function position(node,pane,force){
 if(scrubbing===pane||!node||!pane.clientHeight)return;
 if(force||node.offsetTop<pane.scrollTop||node.offsetTop+node.offsetHeight>pane.scrollTop+pane.clientHeight)
 move(pane,node.offsetTop-Math.max(0,Math.min(pane.clientHeight*.27,(pane.clientHeight-node.offsetHeight)/2)));
}
const programmed=new WeakMap();
function move(pane,y){pane.scrollTop=Math.max(0,y);programmed.set(pane,pane.scrollTop)}
function bindFeed(pane,items){
 pane.onscroll=()=>{
 if(!$('scrub').checked||Math.abs((programmed.get(pane)??0)-pane.scrollTop)<1||!pane.clientHeight)return;
 scrubbing=pane;clearTimeout(scrollTimer);
 scrollTimer=setTimeout(()=>{const a=items();if(!a.length){scrubbing=null;return}
 const pos=pane.scrollTop+pane.clientHeight*.27;
 const item=pane.scrollTop<1?a[0]:pane.scrollTop+pane.clientHeight>=pane.scrollHeight-2?a.at(-1):a.find(r=>r.node.offsetTop+r.node.offsetHeight>pos);
 if(item)seek(timeOf(item),pane);scrubbing=null},100)
 };
 pane.addEventListener('focusin',()=>{programmed.set(pane,pane.scrollTop);clearTimeout(scrollTimer);scrubbing=null});
 pane.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const a=items(),j=a.findIndex(r=>r.node===document.activeElement);const r=a[clamp(j+(e.key==='ArrowDown'?1:-1),0,a.length-1)];if(r){r.node.focus({preventScroll:true});jump(r)}}};
}
bindFeed($('chat'),()=>chat);bindFeed($('cards'),()=>cards);
function jump(r){clearTimeout(scrollTimer);scrubbing=null;if(r.kind==='chat')notify('Approximate chat position');seek(timeOf(r))}
function sync(force){
 range.value=current;$('clock').textContent=stamp(current);
 const ci=cards.findLastIndex(r=>r.start<=current),cr=cards[ci],active=cr&&current<cr.end?cr:null;
 if(force||previousCard!==cr){previousCard=cr;if(cr)position(cr.node,$('cards'),true);else if(!scrubbing)move($('cards'),0)}
 for(const item of cards)if(item._on!==!!(item.start<=current&&current<item.end)){item._on=!item._on;item.node.classList.toggle('active',item._on)}
 $('prevCard').disabled=ci<0||ci===0&&!!active;$('nextCard').disabled=ci+1>=cards.length;
 let focus=chat.findLast(x=>x.start<=current+.00001);
 if(force||focus!==previousChat||previousChat?.host&&previousChat.end<=current&&previousChat.node.classList.contains('active')){
 previousChat=focus;for(const item of chat)item.node.classList.toggle('active',item.host?item.start<=current&&current<item.end:item===focus);
 if(focus)position(focus.node,$('chat'),true);else if(!scrubbing)move($('chat'),0);
 for(const item of graphItems)item.n.classList.toggle('lit',item.isHost?!!focus?.host:item.name===focus?.title&&!focus?.host)
 }
 const signal=matchRows.findLast(r=>Number.isFinite(r.start)&&r.start<=current);
 if(force||activeSignal!==signal){activeSignal=signal;for(const item of matchRows)item.tile?.classList.toggle('active',item===signal);if(signal&&!$('query').value&&signal.tile&&$('moments').clientWidth&&$('moments').scrollWidth>$('moments').clientWidth){const p=$('moments'),b=signal.tile.getBoundingClientRect(),box=p.getBoundingClientRect();if(b.left<box.left||b.right>box.right)p.scrollLeft+=b.left-box.left}}
 overlay()
}
const modes={reference:'Informed · reviewed',informed:'Informed · reviewed','base-en':'Whisper base.en · raw',adaptive:'Adaptive',singlish:'Singlish','forced-en':'English',acoustic:'Voice enhanced'};
function renderChat(){
 const pane=$('chat');pane.replaceChildren();move(pane,0);
 const viewer=comments.map(x=>({...x,start:clamp(x.detail.collectorSeconds+(+$('offset').value||0),0,duration-.001)}));
 const speechRows=raw?scope.baseline:speech.filter(r=>r.layer===layer);
 chat=[...speechRows.filter(r=>r.text?.trim()).map(r=>({...r,host:true})),...viewer].sort((a,b)=>a.start-b.start);
 $('timing').hidden=!viewer.length;$('mode').textContent=modes[raw?'base-en':layer]||'Host';$('raw').setAttribute('aria-pressed',String(raw));$('informed').setAttribute('aria-pressed',String(!raw));$('compare').hidden=!scope.baseline?.length;
 const people=[...new Set(viewer.map(r=>r.title))];
 for(const r of chat){
 const b=button('',()=>jump(r),'message'+(r.host?' host':'')),name=r.host?'Host':r.title;
 const avatar=el('span','avatar tone'+(people.indexOf(name)%4),r.host?'':name.replace(/^@/,'').slice(0,2).toUpperCase());if(r.host)avatar.append(icon('sound'));avatar.setAttribute('aria-hidden','true');
 const body=el('span','bubble'),author=el('span','author',name);author.append(el('span','time',(r.host?'':'≈ ')+stamp(r.start)));body.append(author,el('span','copy',r.text));b.append(avatar,body);pane.append(b);r.node=b
 }
 if(!chat.length)pane.append(el('p','empty','No conversation available.'));sync(true)
}
$('raw').onclick=()=>{raw=true;renderChat()};$('informed').onclick=()=>{raw=false;layer=$('layer').options[0].value;$('layer').value=layer;renderChat()};
$('layer').onchange=()=>{layer=$('layer').value;raw=false;renderChat()};$('offset').onchange=()=>{$('offset').value=clamp(+$('offset').value,-600,600);renderChat()};
function renderCards(){
 const pane=$('cards');pane.replaceChildren();move(pane,0);
 const filter=$('filter').value;cards=rows.filter(x=>filter==='all'?['card','scene'].includes(x.kind):x.kind===filter);
 const counts=new Map();for(const r of cards)counts.set(r.title,(counts.get(r.title)||0)+1);
 const positions=new Map();
 for(const r of cards){
 const count=counts.get(r.title),idx=(positions.get(r.title)||0)+1;positions.set(r.title,idx);
 const b=button('',()=>{jump(r);if(!r.image&&r.detail?.singleFrame)capture(r)},'product');b.title='Jump to '+r.title;
 if(r.image){const im=el('img','thumb');im.src=r.image;im.alt='';im.loading='lazy';b.append(im)}else{const thumb=el('span','thumb');thumb.append(icon('card'));b.append(thumb)}
 const info=el('span','info'),span=r.end-r.start;info.append(el('strong','',r.title),el('small','',(r.detail?.singleFrame?'Frame':span.toFixed(span<1?2:1)+' s')+(count>1?'  ·  '+idx+' of '+count:'')));
 b.append(info,el('span','time',stamp(r.start)));r.node=b;r._on=false;pane.append(b)
 }
 if(!cards.length)pane.append(el('p','empty','No appearances in this view.')); sync(true)
}
// Use the current media element for a source frame when a standalone crop is unavailable.
function capture(r,now=false){
 const draw=()=>{if(!r.node||!v.videoWidth||current<r.start||current>r.end)return;const c=el('canvas','thumb');c.width=60;c.height=120;c.getContext('2d').drawImage(v,0,0,60,120);r.node.firstChild.replaceWith(c)};
 if(now)draw();else v.addEventListener('seeked',draw,{once:true})
}
$('filter').onchange=renderCards;
$('prevCard').onclick=()=>{const r=cards.findLast(r=>r.end<=current);if(r)jump(r)};
$('nextCard').onclick=()=>{const r=cards.find(r=>r.start>current);if(r)jump(r)};
function openDialog(title,...children){$('detailTitle').textContent=title;$('detailBody').replaceChildren(...children);if(!$('detail').open)$('detail').showModal()}
all('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
all('dialog').forEach(d=>d.onclick=e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}});
function links(items){const list=el('div','dates');for(const r of items){const t=r.kind==='chat'?clamp(r.detail.collectorSeconds+(+$('offset').value||0),0,duration-.001):r.start;const b=button((r.kind==='chat'?'≈ ':'')+stamp(t)+'  '+(r.kind==='chat'?r.title+' · '+r.text:r.kind==='speech'?'Host · '+r.text.slice(0,72)+(r.text.length>72?'…':''):r.title),()=>{$('detail').close();if(r.kind==='chat'){const m=chat.find(m=>m.id===r.id||m.alias?.includes(r.id));if(m)jump(m)}else jump(r)});list.append(b)}return list}
function show(r,tourIndex){
 if(r.kind==='chat'){const m=chat.find(m=>m.id===r.id||m.alias?.includes(r.id));if(m){choose('chat');jump(m)}return}
 if(Number.isFinite(r.start))jump(r);
 if(r.kind==='speech'&&tourIndex===undefined){choose('chat');return}
 const body=[];
 if(r.image){const im=el('img','preview');im.src=r.image;im.alt=r.title;body.push(im)}
 if(['card','scene'].includes(r.kind)){const related=allCards.filter(x=>x.title===r.title);body.push(el('p','',related.length+' appearance'+(related.length===1?'':'s')),links(related))}
 else{body.push(el('p','',r.text||r.title));const related=(r.detail?.links||r.detail?.evidenceIds||r.related||[]).map(k=>byId.get(k)).filter(x=>x&&['card','speech','chat'].includes(x.kind));if(related.length)body.push(links(related))}
 if(tourIndex!=null){const bar=el('div','tourActions');const prev=button('Previous',()=>show(tour[tourIndex-1],tourIndex-1));prev.disabled=tourIndex===0;
 bar.append(prev,el('span','',tourIndex+1+' / '+tour.length),button(tourIndex===tour.length-1?'Finish':'Next',()=>tourIndex+1>=tour.length?$('detail').close():show(tour[tourIndex+1],tourIndex+1),'primary'));body.push(bar)}
 openDialog((Number.isFinite(r.start)?stamp(r.start)+' · ':'')+(r.kind==='speech'?'Host':r.title),...body)
}
function renderNetwork(){
 const root=$('network');root.replaceChildren();graphItems=[];
 const viewers=new Map(), edges=new Map(), host='Host';
 for(const r of comments){
  if(!viewers.has(r.title))viewers.set(r.title,[]);
  viewers.get(r.title).push(r)
 }
 const handles=new Map([...viewers.keys()].map(n=>[n.toLowerCase(),n]));
 const addresses=new Set((scope.hostForms||[]).map(t=>t.toLowerCase()));
 const add=(u,v,r)=>{
  if(u===v)return;
  const key=JSON.stringify([u,v].sort());
  if(!edges.has(key))edges.set(key,{u,v,items:new Set()});
  edges.get(key).items.add(r)
 };
 for(const r of comments){
  for(const m of r.text.matchAll(/@[\p{L}\p{N}_.]+/gu)){
   const n=handles.get(m[0].toLowerCase());if(n)add(r.title,n,r)
  }
  if(r.detail.toHost||words(r.text.replace(/@[\p{L}\p{N}_.]+/gu,'')).some(w=>addresses.has(w)))add(r.title,host,r)
 }
 const degree=n=>[...edges.values()].filter(e=>e.u===n||e.v===n).length;
 const ranked=[...viewers].sort(([a,x],[b,y])=>degree(b)-degree(a)||y.length-x.length).slice(0,9);
 $('people').textContent=viewers.size?viewers.size+' viewer'+(viewers.size===1?'':'s'):'';
 $('legend').textContent=viewers.size?'Teal · likely host address     Gold · @mention':'';
 if(!ranked.length){
  root.append(svg('text',{x:205,y:75,'text-anchor':'middle'},'No viewer comments in this replay'));
  return
 }
 const hostItems=[...new Set([...edges.values()].filter(e=>[e.u,e.v].includes(host)).flatMap(e=>[...e.items]))];
 const pos=[[95,68],[302,65],[201,18],[52,20],[347,20],[57,118],[351,118],[150,119],[257,119]];
 const points=new Map([[host,[201,69]],...ranked.map(([name],i)=>[name,pos[i]])]);
 const activate=(n,fn)=>{n.onclick=fn;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn()}}};
 for(const {u,v,items} of edges.values()){
  if(!points.has(u)||!points.has(v))continue;
  const [x1,y1]=points.get(u),[x2,y2]=points.get(v),address=u===host||v===host;
  const bend=!address&&Math.abs(y1-y2)<30?-32:0;
  const d='M'+x1+' '+y1+'Q'+(x1+x2)/2+' '+((y1+y2)/2+bend)+' '+x2+' '+y2;
  const title=address?'Likely addressed to the host':'Direct @mention';
  const edge=svg('g',{role:'button',tabindex:0,'aria-label':u+' and '+v+' · '+title});
  edge.append(svg('title',{},u+' · '+v+' · '+title),svg('path',{d,fill:'none',stroke:'transparent','stroke-width':12}),svg('path',{d,fill:'none',stroke:address?'#76cdd2':'#e2c044','stroke-width':address?1.7:2.5,'stroke-dasharray':address?'4 3':'none'}));
  activate(edge,()=>openDialog(title,links([...items])));root.append(edge)
 }
 for(const [name,items] of [[host,hostItems],...ranked]){
  const [x,y]=points.get(name),isHost=name===host,rad=isHost?14:5+Math.min(6,Math.sqrt(items.length)*2);
  const n=svg('g',{tabindex:0,role:'button','aria-label':name+(isHost?'':', '+items.length)});
  const label=name.replace(/^@/,'');n.append(svg('title',{},name),svg('circle',{cx:x,cy:y,r:rad,fill:isHost?'#fff':'#8bdbde'}),svg('text',{x,y:y+rad+14,'text-anchor':'middle'},label.length>12?label.slice(0,11)+'…':label));
  if(isHost)n.append(svg('path',{d:'M195 70v-3m4 7V63m4 14V61m4 12v-7',stroke:'#002147','stroke-width':2}));
  activate(n,()=>openDialog(isHost&&items.length?'Likely addressed to the host':name,links(isHost&&!items.length?chat.filter(r=>r.host):items)));
  root.append(n);graphItems.push({n,name,isHost})
 }
}
const normalize=s=>String(s||'').toLowerCase().normalize('NFKD');
const words=s=>normalize(s).match(/[\p{L}\p{N}]+/gu)||[];
const stop=new Set(words('show me every all of which when by in was did the a an to what where for involved involving discussed generated interaction with cards card seller of about and appear appearances appearance'));
function search(){
 const q=normalize($('query').value).trim();$('clear').hidden=!q;
 const terms=words(q).filter(t=>!stop.has(t)).map(t=>({prices:'price',reject:'reject',reactions:'reaction',rejected:'reject'}[t]||t));
 const focused=/\bappear(?:ance|ances)?\b/.test(q);
 const base=[...signals,...allCards,...comments,...speech.filter(r=>r.layer===layer)];
 if(!q)matchRows=signals;
 else matchRows=base.map(r=>{
 if(focused&&r.kind!=='card')return null;
 const a=normalize(r.title),s=a+' '+normalize(r.kind==='card'?'':r.text);
 const relevance=terms.filter(t=>s.includes(t)||t==='reject'&&/ruled out|rejected|cannot lah/.test(s)||t==='price'&&/dollar|bid|\$|price/.test(s)).length;
 if(terms.length&&relevance!==terms.length)return null;
 return {r,score:(signals.includes(r)?6:0)+(terms.every(t=>a.includes(t))?3:0)}
 }).filter(Boolean).sort((a,b)=>b.score-a.score||(a.r.start??a.r.detail?.collectorSeconds)-(b.r.start??b.r.detail?.collectorSeconds)).map(m=>m.r);
 const p=$('moments');p.replaceChildren();p.scrollLeft=0;
 for(const r of matchRows){
 const b=button('',()=>show(r),'moment'),k=r.kind,t=el('span','time');t.append(icon(k==='card'?'card':k==='speech'?'sound':k==='chat'||k==='conversation'?'chat':'pulse'),document.createTextNode((k==='chat'?'≈ ':'')+stamp(r.start??r.detail?.collectorSeconds)));
 const caption=k==='speech'?r.text:k==='chat'?r.title+' · '+r.text:r.title;b.append(t,el('span','caption',caption));b.title=caption;r.tile=b;p.append(b)
 }
 if(!matchRows.length)p.append(el('div','empty',q?'No matches. Try another card, viewer or phrase.':'No highlights available.'));
 activeSignal=null;sync(false);updateArrows()
}
function updateArrows(){const p=$('moments');$('prevMoment').disabled=p.scrollLeft<1;$('nextMoment').disabled=p.scrollLeft+p.clientWidth>=p.scrollWidth-1}
$('moments').onscroll=updateArrows;
for(const [k,dir] of [['prevMoment',-1],['nextMoment',1]])$(k).onclick=()=>{const p=$('moments');p.scrollBy({left:dir*Math.max(160,p.clientWidth*.75),behavior:'smooth'})};
$('searchForm').onsubmit=e=>{e.preventDefault();if(matchRows.length&&$('query').value.trim())show(matchRows[0])};$('query').oninput=search;$('clear').onclick=()=>{$('query').value='';search();$('query').focus()};
$('guide').onclick=()=>{if(tour.length)show(tour[0],0)};
function choose(tab){mode=tab;for(const p of all('[data-panel]'))p.classList.toggle('chosen',p.dataset.panel===tab);for(const b of all('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));sync(true);updateArrows()}
all('[data-tab]').forEach(b=>b.onclick=()=>choose(b.dataset.tab));
let width=51;const divider=$('divider');
function split(n){width=clamp(Math.round(n),40,65);document.documentElement.style.setProperty('--split',width+'%');divider.setAttribute('aria-valuenow',width);sync(true)}
divider.onpointerdown=e=>{divider.setPointerCapture(e.pointerId);e.preventDefault()};
divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId)){const b=divider.parentElement.getBoundingClientRect();split(100*(e.clientX-b.left)/b.width)}};
divider.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();split(width+(e.key==='ArrowLeft'?-2:2))}};
$('layout').onclick=()=>split(width===51?60:width>51?43:51);
$('more').onclick=()=>$('settings').showModal();
$('reset').onclick=()=>{split(51);$('offset').value=0;$('speed').value=1;v.playbackRate=1;$('filter').value='card';$('scrub').checked=true;if($('overlay').hasAttribute('hidden'))$('master').click();$('informed').click();renderCards();$('query').value='';search();choose('chat');$('settings').close()};
window.onresize=()=>{sync(true);updateArrows()};
function initialize(input){
 scope=input;rows=input.rows;byId=new Map(rows.map(r=>[r.id,r]));boxes=input.boxes||{};
 allCards=rows.filter(r=>r.kind==='card').sort((a,b)=>a.start-b.start);
 speech=rows.filter(r=>r.kind==='speech'&&r.layer!=='base-en'||r.kind==='acoustic'&&r.layer==='acoustic');
 if(!input.baseline)input.baseline=rows.filter(r=>r.layer==='base-en');
 const layers=[...new Set(speech.map(r=>r.layer))].sort((a,b)=>Number(b==='reference')-Number(a==='reference'));
 layer=layers[0];raw=false;$('layer').replaceChildren(...layers.map(k=>{const o=el('option','',modes[k]||k);o.value=k;return o}));
 $('filter').value='card';$('filter').parentElement.hidden=!rows.some(r=>r.kind==='scene');
 comments=[];const recent=new Map();
 for(const r of rows.filter(r=>r.kind==='chat'&&Number.isFinite(r.detail?.collectorSeconds)).sort((a,b)=>a.detail.collectorSeconds-b.detail.collectorSeconds)){
 const k=r.title+'\n'+r.text,prior=recent.get(k);if(prior&&r.detail.collectorSeconds-prior.detail.collectorSeconds<.6){prior.alias.push(r.id);continue}
 const c={...r,alias:[]};comments.push(c);recent.set(k,c)
 }
 $('offsetLabel').hidden=!comments.length;
 $('viewers').hidden=!comments.length;
 $('viewers').textContent=comments.length+' comments';
 $('viewers').onclick=()=>openDialog('Viewer comments',links(comments));
 $('timing').textContent=input.aliases?'≈ Chat · aliases':'≈ Chat timing';
 signals=rows.filter(r=>['commercial','conversation'].includes(r.kind)&&Number.isFinite(r.start)&&r.layer!=='automatic');
 if(!signals.length)signals=rows.filter(r=>['commercial','conversation'].includes(r.kind)&&Number.isFinite(r.start));
 tour=(input.guide||[]).map(id=>byId.get(id)).filter(Boolean);if(!tour.length)tour=signals;$('guide').disabled=!tour.length;
 $('query').value='';$('query').placeholder=comments.length?'Search cards, viewers or moments':'Search cards or moments';
 $('loadLabel').hidden=!data.publicOnly;
 const track=allCards.find(r=>boxes[r.id]?.length);
 $('tracked').hidden=!input.publicOnly||!track;
 $('tracked').onclick=()=>{if($('overlay').hasAttribute('hidden'))$('master').click();jump(track)};
 $('master').hidden=!track;


 choose('chat');renderNetwork();renderChat();renderCards();search();
}
$('load').onchange=async()=>{
 try{
 const file=$('load').files[0];if(!file)return;
 if(file.size>32000000)throw Error('Replay file too large');
 const input=JSON.parse(await file.text());
 if(input.format!=='reveal-addon-1'||input.session!==data.session||input.proof?.length!==parts.length||!parts.every((p,i)=>p.sourcePcmSha256===input.proof[i]?.pcm&&p.sourcePartSha256===input.proof[i]?.source)||!Array.isArray(input.rows))throw Error('This file belongs to a different recording.');
 if(input.rows.some(r=>r.image&&!/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(r.image)))throw Error('Unsupported image');
 initialize(input);$('openPrivate').hidden=true;$('settings').close();notify('Private conversation opened on this device');seek(current);
 }catch(e){$('loadStatus').textContent=e.message;notify(e.message)}
};
initialize(data);
$('openPrivate').hidden=!data.publicOnly;
$('openPrivate').onclick=()=>$('load').click();
seek(0);
window.REVEAL={seek,get current(){return current},get part(){return part},get cards(){return cards.length},get messages(){return chat.length}};
})().catch(err=>{document.getElementById('noMedia').hidden=false;document.getElementById('noMedia').textContent='Unable to load this replay. '+err.message;console.error(err)});
