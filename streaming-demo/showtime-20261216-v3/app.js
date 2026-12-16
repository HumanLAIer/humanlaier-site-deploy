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
let chat=[],cards=[],allCards=[],comments=[],speech=[],signals=[],tour=[],layer='',raw=false,mode='chat',drawing='',previousCard,previousChat,byId,boxes,rows,scope,matchRows=[],activeSignal;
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
function jump(r){clearTimeout(scrollTimer);scrubbing=null;if(r.kind==='chat'||r.action)notify('Approximate chat position');seek(timeOf(r))}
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

 }
 networkTick();
 const signal=matchRows.findLast(r=>Number.isFinite(r.start)&&r.start<=current);
 if(force||activeSignal!==signal){activeSignal=signal;for(const item of matchRows)item.tile?.classList.toggle('active',item===signal);if(signal&&!$('query').value&&signal.tile&&$('moments').clientWidth&&$('moments').scrollWidth>$('moments').clientWidth){const p=$('moments'),b=signal.tile.getBoundingClientRect(),box=p.getBoundingClientRect();if(b.left<box.left||b.right>box.right)p.scrollLeft+=b.left-box.left}}
 overlay()
}
const modes={reference:'Informed · reviewed',informed:'Informed · reviewed','base-en':'Whisper base.en · raw',adaptive:'Adaptive',singlish:'Singlish','forced-en':'English',acoustic:'Voice enhanced'};
function renderChat(){
 const pane=$('chat');pane.replaceChildren();move(pane,0);
 const viewer=comments.map(x=>({...x,start:clamp(x.detail.collectorSeconds+(+$('offset').value||0),0,duration-.001)}));
 const speechRows=raw?scope.baseline:speech.filter(r=>r.layer===layer);
 chat=[...speechRows.filter(r=>r.text?.trim()).map(r=>({...r,host:true})),...viewer,...roomRows(scope,+$('offset').value||0)].sort((a,b)=>a.start-b.start);
 $('timing').hidden=!viewer.length;$('mode').textContent=modes[raw?'base-en':layer]||'Host';$('raw').setAttribute('aria-pressed',String(raw));$('informed').setAttribute('aria-pressed',String(!raw));$('compare').hidden=!scope.baseline?.length;
 const people=[...new Set(viewer.map(r=>r.title))];
 for(const r of chat){
 if(r.action){
  const b=button('≈ '+stamp(r.start)+'  '+r.title,()=>jump(r),'action '+r.action);
  b.prepend(el('span','',({like:'♥',join:'↗',follow:'★',gift:'◆',share:'↗'})[r.action]));
  pane.append(b);r.node=b;continue
 }
 const b=button('',()=>jump(r),'message'+(r.host?' host':'')),name=r.host?'Host':r.title;
 const avatar=el('span','avatar tone'+(people.indexOf(name)%4),r.host?'':name.replace(/^@/,'').slice(0,2).toUpperCase());if(r.host)avatar.append(icon('sound'));avatar.setAttribute('aria-hidden','true');
 const body=el('span','bubble'),author=el('span','author',name);author.append(el('span','time',(r.host?'':'≈ ')+stamp(r.start)));body.append(author,el('span','copy',r.text));b.append(avatar,body);pane.append(b);r.node=b
 }
 renderNetwork();if(!chat.length)pane.append(el('p','empty','No conversation available.'));sync(true)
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
// Derive activity only from the shared playback clock, including on paused seeks.
const netPanel=document.querySelector('.panel.network'), home=document.createComment('constellation');
netPanel.before(home);
const big=$('expanded'), motionPref=matchMedia('(prefers-reduced-motion: reduce)');
const palette={peer:'#f4cf57',address:'#65dce0',call:'#d9b6ff',chat:'#7ce9df',speech:'#fff',join:'#7ddefa',like:'#ff91b5',follow:'#f4cf57',share:'#99dfc0',gift:'#ffa47b'};
const eventNames={join:'joined',like:'liked the LIVE',follow:'followed the host',gift:'sent a gift',share:'shared the LIVE'};
function roomRows(input,offset){
 const raw=input.room||input.rows.filter(r=>r.kind==='event').map(r=>[r.detail?.collectorSeconds,r.detail?.eventType]);
 const result=[],prior=new Map();
 for(const [time,action] of raw.filter(([t,k])=>Number.isFinite(t)&&Object.hasOwn(eventNames,k)).sort((a,b)=>a[0]-b[0])){
  const last=prior.get(action),start=time+offset;
  if(start<0||start>=duration)continue;
  if(last&&last.action===action&&start-last.start<1){last.units++;continue}
  result.push({kind:'room',action,start,units:1});prior.set(action,result.at(-1))
 }
 for(const r of result){
  const n=r.units;r.title=r.action==='join'?(n===1?'A viewer joined':n+' joins'):n===1?'Someone '+eventNames[r.action]:n+' '+r.action+' events';
 }
 return result
}
let networkTick=()=>{},recentOnly=false;
function expandNet(){
 if(big.open)return;
 $('netMount').append(netPanel);$('enlarge').hidden=true;big.showModal();renderNetwork();
}
$('enlarge').onclick=expandNet;
big.onclose=()=>{home.after(netPanel);$('enlarge').hidden=false;$('activityFilter').value='all';$('findPerson').value='';renderNetwork();$('enlarge').focus({preventScroll:true})};
$('netPlay').onclick=toggle;$('netSeek').max=duration;$('netSeek').oninput=e=>seek(+e.target.value);
$('moment').onclick=()=>{recentOnly=!recentOnly;$('moment').setAttribute('aria-pressed',String(recentOnly));renderNetwork()};
$('roomActivity').onclick=()=>{expandNet();$('activityFilter').value='room';$('findPerson').value='';renderNetwork()};
$('findPerson').oninput=$('activityFilter').onchange=$('motion').onchange=()=>renderNetwork();
v.addEventListener('play',()=>networkTick());v.addEventListener('pause',()=>networkTick());
function renderNetwork(){
 const root=$('network'),host='Host',people=new Map(),edges=new Map(),log=[],room=chat.filter(r=>r.action);
 const filter=$('activityFilter').value,query=$('findPerson').value.toLowerCase().trim(),wide=big.open;
 const addPerson=(name,r)=>{if(!people.has(name))people.set(name,[]);people.get(name).push(r)};
 root.replaceChildren();
 for(const r of chat)if(!r.host&&!r.action)addPerson(r.title,r);
 const lookup=new Map([...people.keys()].map(n=>[n.toLowerCase(),n]));
 const addr=new Set((scope.hostForms||[]).map(w=>w.toLowerCase()));
 const titles={peer:'Direct @mention',address:'Likely addressed to the host',call:'Possible host call-out'};
 function connect(from,to,kind,r){
  if(!to||to===from||!people.has(to)&&to!==host)return;
  const key=JSON.stringify([from,to,kind]);
  if(!edges.has(key))edges.set(key,{from,to,kind,items:[]});
  edges.get(key).items.push(r);log.push({r,kind,from,to})
 }
 for(const r of chat){
  if(r.action){log.push({r,kind:'room'});continue}
  if(r.host){
   log.push({r,kind:'speech',from:host});
   for(const dest of new Set(words(r.text).map(w=>scope.hostHints?.[w]).filter(Boolean)))connect(host,dest,'call',r);
   continue
  }
  log.push({r,kind:'chat',from:r.title});
  const handle=/@[\p{L}\p{N}_.]+/gu;
  for(const tag of new Set(r.text.match(handle)||[]))connect(r.title,lookup.get(tag.toLowerCase().replace(/\.+$/,'')),'peer',r);
  if(r.detail.toHost||words(r.text.replace(handle,'')).some(w=>addr.has(w)))connect(r.title,host,'address',r)
 }
 const matches=n=>!query||n?.toLowerCase().includes(query);
 const allowed=e=>(filter==='all'||filter===e.kind)&&(matches(e.from)||matches(e.to));
 const list=log.filter(allowed),ties=[...edges.values()].filter(allowed);
 const recentStart=t=>{let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].r.start<=t)lo=mid+1;else hi=mid}return lo-1};
 const count=people.size;
 $('people').textContent=count+' viewer'+(count===1?'':'s');
 $('legend').textContent='Gold  @mention   ·   Teal  to host?   ·   Lilac  call-out?';
 // Group direct correspondents together. Stable slots keep labels readable while
 // local attraction shifts the cluster toward the active conversation.
 const weights=new Map();
 for(const e of ties)for(const n of [e.from,e.to])weights.set(n,(weights.get(n)||0)+(e.kind==='peer'?10:1));
 const rank=n=>weights.get(n)||0;
 // Use directly connected viewers as neighbors. Keep the rest in stable order.
 const ranked=[...people.keys()].sort((a,b)=>Number(matches(b))-Number(matches(a))||rank(b)-rank(a)||people.get(b).length-people.get(a).length);
 const first=ranked[0],adjacent=new Set(ties.filter(e=>e.kind==='peer'&&[e.from,e.to].includes(first)).flatMap(e=>[e.from,e.to]));
 if(first)ranked.splice(1,ranked.length-1,...ranked.slice(1).sort((a,b)=>Number(adjacent.has(b))-Number(adjacent.has(a))));
 const slots=[[119,75],[48,29],[48,120],[291,74],[359,29],[359,120],[205,19],[149,122],[258,122]];
 const select=(g,fn)=>{g.onclick=fn;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();fn()}}};
 const point=new Map([[host,[205,74]],...ranked.slice(0,slots.length).map((n,i)=>[n,slots[i]])]);
 const drawn=[],nodes=[],controls=svg('g',{});
 const roomMark=svg('g',{'aria-hidden':'true',transform:'translate(290 23)'});
 const markRing=svg('circle',{r:10,fill:'none','stroke-width':2}),markDot=svg('circle',{r:7,fill:'#9ec2d0'});
 const markText=svg('text',{'text-anchor':'middle',y:21},'Room');
 roomMark.append(markRing,markDot,markText);
 if(room.length)root.append(roomMark);
 const set=(node,attrs)=>{for(const k in attrs)node.setAttribute(k,attrs[k])};
 const edgeLayer=svg('g',{});root.append(edgeLayer);
 for(const e of ties){
  if(!point.has(e.from)||!point.has(e.to))continue;
  const color=palette[e.kind],title=titles[e.kind],desc=e.from+' → '+e.to+' · '+title;
  const g=svg('g',{cursor:'pointer'}),control=svg('g',{role:'button',tabindex:0,'aria-label':desc});
  control.append(svg('title',{},desc),svg('circle',{r:9,fill:'transparent'}));controls.append(control);
  const hit=svg('path',{fill:'none',stroke:'transparent','stroke-width':11});
  const path=svg('path',{fill:'none',stroke:color,'stroke-dasharray':e.kind==='call'?'1 4':e.kind==='address'?'4 3':'none','stroke-linecap':'round'});
  const arrow=svg('path',{d:'M-6 -3 L1 0 L-6 3Z',fill:color});
  g.append(svg('title',{},desc),hit,path,arrow);edgeLayer.append(g);
  select(control,()=>openDialog(desc,...(e.kind==='call'?[el('p','','A name in this passage may refer to this viewer. The match and timing are approximate.')]:[]),links(e.items)));
  g.onclick=control.onclick;drawn.push({...e,g,control,path,hit,arrow})
 }
 root.append(controls);
 for(const [name,xy] of point){
  const isHost=name===host,items=isHost?chat.filter(r=>r.host):people.get(name),r=isHost?12:5+Math.min(5,Math.sqrt(items.length)*1.65);
  const g=svg('g',{role:'button',tabindex:0,'aria-label':isHost?host:name+', '+items.length});
  const circle=(rad,fill)=>svg('circle',{cx:0,cy:0,r:rad,fill});
  const ring=circle(r,'none'),halo=circle(r,'none'),core=circle(r,isHost?'white':palette.chat);
  for(const n of [halo,ring])set(n,{'pointer-events':'none','stroke-width':1.5});
  const nameText=name.replace(/^@/,'');
  g.append(svg('title',{},name),circle(16,'transparent'),ring,halo,core,svg('text',{y:r+14,'text-anchor':'middle'},nameText.length>12?nameText.slice(0,11)+'…':nameText));
  if(isHost)g.append(svg('path',{d:'M-6 2v-4m4 7V-5m4 12V-7m4 10v-6',stroke:'#002147','stroke-width':2}));
  select(g,()=>{
   const body=[];
   for(const e of [...edges.values()].filter(e=>e.to===name||e.from===name)){
    body.push(el('p','',e.from+' → '+e.to+' · '+titles[e.kind]),links(e.items))
   }
   body.push(el('p','',isHost?'Host passages':'Comments'),links(items));openDialog(name,...body)
  });
  root.append(g);nodes.push({name,g,xy,core,ring,halo,r})
 }
 const chart=$('roomChart');chart.replaceChildren();$('roomActivity').hidden=!room.length;
 const bins=Array(60).fill(0);for(const e of room)bins[Math.floor(e.start/duration*60)]+=e.units;
 const max=Math.max(1,...bins);
 bins.forEach((n,i)=>{const h=1+16*Math.sqrt(n/max);chart.append(svg('rect',{x:i*3,y:20-h,width:2,height:h,fill:n?'#6fc7d2':'#456681'}))});
 const cursor=svg('rect',{width:2,y:0,height:22,fill:'#fff'});chart.append(cursor);
 const history=$('activityLog');history.replaceChildren();
 const label=e=>e.kind==='room'?e.r.title:e.to?e.from+' → '+e.to+' · '+titles[e.kind]:e.from+' · '+e.r.text;
 if(wide){
  for(const e of list){
   e.btn=button((e.r.host?'':'≈ ')+stamp(e.r.start)+'  '+label(e),()=>seek(e.r.start));history.append(e.btn)
  }
  if(!list.length)history.append(el('p','','No matching activity.'))
 }
 let lastRow;
 networkTick=()=>{
  const t=current,power=motionPref.matches?0:+$('motion').value,span=4.6;
  const active=new Map(),near=new Set(),positions=new Map(),attract=new Map();
  let latest;
  for(let i=recentStart(t);i>=0;i--){
   const e=list[i],age=t-e.r.start;if(age<0)continue;
   latest??=e;if(age>30)break;
   for(const n of [e.from,e.to])if(n){
    near.add(n);
    if(age<span&&!active.has(n))active.set(n,{age,color:palette[e.kind]})
   }
   if(e.to&&age<(recentOnly?30:span)&&point.has(e.from)&&point.has(e.to))for(const [a,b] of [[e.to,e.from],[e.from,e.to]])if(a!==host&&!attract.has(a))attract.set(a,point.get(b))
  }
  for(const {name,g,xy,core,ring,halo,r} of nodes){
   const a=active.get(name),strength=a?1-a.age/span:0,ink=a?.color||palette.chat;
   const other=attract.get(name),f=other ? (.055*strength+(recentOnly?.045:0))*power : 0;
   const x=xy[0]+((other?.[0]??xy[0])-xy[0])*f,y=xy[1]+((other?.[1]??xy[1])-xy[1])*f;
   positions.set(name,[x,y]);set(g,{transform:'translate('+x+' '+y+')',opacity:!matches(name)&&!near.has(name)?.21:near.has(name)||name===host?1:recentOnly?.16:.79});
   set(core,{r:r+2*strength*power,fill:name===host?'#fff':a?ink:'#8bd7dc',stroke:a?'white':'none','stroke-width':1.5});
   set(halo,{r:r+4+strength*4*power,stroke:ink,opacity:a?.35+.55*strength:0});
   set(ring,{r:r+6+23*(1-strength)*power,stroke:ink,opacity:strength*power});
  }
  for(const e of drawn){
   const [x,y]=positions.get(e.from),[u,w]=positions.get(e.to),dx=u-x,dy=w-y,len=Math.hypot(dx,dy);
   // Route longer edges out around the neighboring participant.
   const bend=len>135?Math.sign(dx*(y+w-148))*36+9:e.kind==='peer'?12:19;
   const cx=(x+u)/2-dy/len*bend,cy=(y+w)/2+dx/len*bend;
   const d='M'+x+' '+y+'Q'+cx+' '+cy+' '+u+' '+w;
   const last=e.items.findLast(r=>r.start<=t),age=last?t-last.start:Infinity,live=age<span;
   const anchor=len>135?.37:.5;
   const pc=live&&power? .26+.48*age/span:anchor;
   const px=(1-pc)**2*x+2*pc*(1-pc)*cx+pc*pc*u,py=(1-pc)**2*y+2*pc*(1-pc)*cy+pc*pc*w;
   const angle=Math.atan2((1-pc)*(cy-y)+pc*(w-cy),(1-pc)*(cx-x)+pc*(u-cx))*180/Math.PI;
   const at=(a,b,c)=>(1-anchor)**2*a+2*anchor*(1-anchor)*b+anchor*anchor*c;
   set(e.control,{transform:'translate('+at(x,cx,u)+' '+at(y,cy,w)+')'});
   set(e.arrow,{transform:'translate('+px+' '+py+') rotate('+angle+')'});
   set(e.hit,{d});set(e.path,{d,'stroke-width':live?2.8:1.45});
   e.g.setAttribute('opacity',live?1:recentOnly&&age>30?.06:e.kind==='peer'?.85:.54)
  }
  // Keep a like or follow legible when joins land in the same batch.
  const last=room.findLast(r=>r.start<=t);
  const event=(last&&t-last.start<span&&room.findLast(r=>r.start<=t&&t-r.start<span&&r.action!=='join'))||last;
  const age=event?t-event.start:Infinity;
  const pulse=age<span?1-age/span:0,color=event?palette[event.action]:'#fff';
  set(markDot,{fill:pulse?color:'#85a5b9',r:5+4*pulse*power});
  set(markRing,{stroke:color,r:9+14*(1-pulse)*power,opacity:pulse});
  markText.textContent=pulse?({like:'♥ Like',join:'Join',follow:'Follow',share:'Share',gift:'Gift'})[event.action]:'Room';
  set(cursor,{x:177*t/duration,width:1+pulse*power*2,fill:pulse?color:'#fff'});
  const status=$('roomStatus');
  const message=pulse?'≈ '+event.title:'Room activity';if(status.textContent!==message)status.textContent=message;
  status.style.color=pulse?color:'#d9edf3';
  $('roomActivity').style.backgroundColor='rgba(99,198,220,'+(.04+pulse*.19*power)+')';
  if(wide){
   $('netTime').textContent=stamp(t);$('netSeek').value=t;$('netPlay').textContent=v.paused?'Play':'Pause';
   if(lastRow!==latest){lastRow?.btn.classList.remove('active');lastRow=latest;
    if(latest){latest.btn.classList.add('active');history.scrollTop=latest.btn.offsetTop-history.clientHeight*.27}else history.scrollTop=0}
  }
 };
 networkTick()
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


 choose('chat');renderChat();renderCards();search();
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
