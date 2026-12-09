(function(){'use strict';const D=window.HLData,M=window.HLMetrics,NS='http://www.w3.org/2000/svg';
 document.getElementById('year').textContent=String(new Date().getFullYear());
 const menu=document.getElementById('menu-button'),nav=document.getElementById('main-nav');
 const main=document.getElementById('content');
 document.querySelector('.skip')?.addEventListener('click',()=>main?.focus({preventScroll:true}));
 function setMenu(open){nav.classList.toggle('is-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Close menu':'Open menu')}
 menu.addEventListener('click',()=>setMenu(!nav.classList.contains('is-open')));
 nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{
  const wasExpanded=nav.classList.contains('is-open');setMenu(false);
  // A link that closes the mobile menu must move keyboard focus to its destination,
  // not leave assistive-technology users at the hidden link or document body.
  if(wasExpanded){const hash=a.getAttribute('href')||'';
   if(hash.startsWith('#')){const target=document.getElementById(hash.slice(1));
    if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
   }
  }
 }));
 function el(parent,name,attrs={},text){const n=document.createElementNS(NS,name);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));if(text!=null)n.textContent=text;parent.appendChild(n);return n}
 function chart(){const choice=document.getElementById('story-select').value;
  const map={'operations-tech':['Operations','Technology'],'leadership-planning':['Leadership & Strategy','Planning & Resources'],'people-external':['People & Administration','External Coordination']};
  const [a,b]=map[choice],series=M.relationSeries(a,b),svg=document.getElementById('story-chart');svg.replaceChildren();
  const x=i=>74+i*105,fy=v=>300-(v-60)*1.03,sy=v=>63+(1-v)*116;
  // Both series retain their own labeled scales; count is January-indexed and sentiment is -1 to +1.
  const base=Math.max(1,series[0].count);const counts=series.map(s=>s.count/base*100);
  for(let k=0;k<5;k++){
   const yy=67+k*56;
   el(svg,'line',{x1:72,y1:yy,x2:628,y2:yy,stroke:'#e2e8e6','stroke-width':1});
  }
  [100,150,200].forEach(v=>{el(svg,'text',{x:55,y:fy(v)+4,fill:'#556a74','text-anchor':'end','font-size':12},String(v))});
  [1,0,-1].forEach(v=>{el(svg,'text',{x:648,y:sy(v)+4,fill:'#556a74','font-size':12},v>0?'+1':String(v))});
  D.months.forEach((month,i)=>el(svg,'text',{x:x(i),y:342,fill:'#576d76','text-anchor':'middle','font-size':12,'font-weight':600},month.slice(0,3)));
  el(svg,'text',{x:72,y:22,fill:'#536d78','font-size':11,'letter-spacing':'1'},'VOLUME INDEX / JAN = 100');
  el(svg,'text',{x:628,y:22,fill:'#536d78','font-size':11,'letter-spacing':'1','text-anchor':'end'},'SENTIMENT / −1 TO +1');
  const freqPath=counts.map((v,i)=>(i?'L':'M')+x(i)+' '+fy(v)).join(' ');
  const sentPath=series.map((v,i)=>(i?'L':'M')+x(i)+' '+sy(v.sentiment)).join(' ');
  el(svg,'path',{d:freqPath,fill:'none',stroke:'#15616d','stroke-width':3.5,'stroke-linejoin':'round'});
  el(svg,'path',{d:sentPath,fill:'none',stroke:'#96671b','stroke-width':3.5,'stroke-linejoin':'round'});
  const current=window.HLApp.state.period;
  el(svg,'line',{x1:x(current),y1:60,x2:x(current),y2:309,stroke:'#9fb1b3','stroke-dasharray':'5 6'});
  counts.forEach((v,i)=>el(svg,'circle',{cx:x(i),cy:fy(v),r:i===current?7:4,fill:'#15616d',stroke:'#fff','stroke-width':2}));
  series.forEach((v,i)=>el(svg,'circle',{cx:x(i),cy:sy(v.sentiment),r:i===current?7:4,fill:'#96671b',stroke:'#fff','stroke-width':2}));
  const final=series[5],pct=((final.count-base)/base)*100,delta=final.sentiment-series[0].sentiment;
  const relationship=choice==='operations-tech'?'Operations and Technology':choice==='leadership-planning'?'Leadership and Planning':'People Services and External Coordination';
  const verb=delta<0?'falls':'rises';
  document.getElementById('story-insight').textContent=`${relationship}: interaction volume is ${pct>=0?'+':''}${pct.toFixed(0)}% against January; estimated sentiment ${verb} by ${Math.abs(delta).toFixed(2)} points over the six periods.`;
 }
 document.getElementById('story-select').addEventListener('change',chart);document.getElementById('period-slider').addEventListener('input',chart);chart();
 let removed=false;
 function scenario(){const svg=document.getElementById('scenario-network');svg.replaceChildren();
  const m=removed?M.reachAfter:M.reachBefore;
  const pairLimit=M.survivorsConnected.pairs;
  const reachable=removed?m.pairs:pairLimit;
  document.getElementById('scenario-reachable').innerHTML=`${reachable} <small>/ ${pairLimit}</small>`;
  document.getElementById('scenario-groups').textContent=String(m.comps.length);
  const button=document.getElementById('scenario-toggle');button.textContent=removed?'Restore the Transformation Office':'Remove the Transformation Office';button.setAttribute('aria-pressed',String(removed));
  document.getElementById('scenario-comment').textContent=removed?`${reachable} of ${pairLimit} pairs remain connected across ${m.comps.length} groups. ${pairLimit-reachable} pairs lose their path when the Transformation Office is removed.`:`All ${pairLimit} pairs of the eleven other teams are connected when the Transformation Office is present.`;
  svg.setAttribute('aria-label',removed?'Fictional working network after removing the Transformation Office: '+m.comps.length+' disconnected groups':'Fictional working network: eleven other teams connected through the Transformation Office');
  const pos=t=>[t.x*.49+2,t.y*.42-2];
  D.working.forEach(([a,b])=>{
   const bridge=a===D.removed||b===D.removed;
   if(removed&&bridge)return;
   const [x1,y1]=pos(M.byTeam.get(a)),[x2,y2]=pos(M.byTeam.get(b));
   el(svg,'line',{x1,y1,x2,y2,stroke:bridge?'#e2c044':'#8facbf','stroke-width':bridge?3.2:1.7,'stroke-dasharray':bridge?'7 5':'none'});
  });
  D.teams.forEach(t=>{
   const [x,y]=pos(t),liaison=t.id===D.removed,gone=removed&&liaison;
   const node=el(svg,'g',{'data-scenario-team':t.id});
   el(node,'title',{},t.name+(gone?' (removed)':''));
   if(liaison&&!gone){el(node,'circle',{cx:x,cy:y,r:17,fill:'none',stroke:'#e2c044','stroke-width':1.2});}
   el(node,'circle',{cx:x,cy:y,r:liaison?11:7,fill:gone?'#002147':liaison?'#e2c044':'#b9d6f2',stroke:liaison?'#e2c044':'#002147','stroke-width':liaison?1.8:1.2});
   if(gone)el(node,'path',{d:`M${x-5} ${y-5}L${x+5} ${y+5}M${x+5} ${y-5}L${x-5} ${y+5}`,stroke:'#e2c044','stroke-width':2,fill:'none'});
   el(node,'text',{x,y:y+(liaison?25:16),'font-size':liaison?12:11,'font-weight':liaison?700:500,'text-anchor':'middle',fill:liaison?'#e2c044':'#e5f2fa'},liaison?(gone?'TO removed':'TO'):t.short);
  });
  // Exact pair witnesses from the existing connected-component result.
  // Keep ordering stable across the remove/restore interaction.
  const pairSvg=document.getElementById('hero-network');pairSvg.replaceChildren();
  const teams=D.teams.filter(t=>t.id!==D.removed);
  const groupOf=new Map(m.comps.flatMap((ids,i)=>ids.map(id=>[id,i])));
  const afterGroup=new Map(M.reachAfter.comps.flatMap((ids,i)=>ids.map(id=>[id,i])));
  const pairs=teams.flatMap((a,i)=>teams.slice(i+1).map(b=>({a,b,baselineGroup:afterGroup.get(a.id)===afterGroup.get(b.id)})));
  pairs.sort((a,b)=>Number(b.baselineGroup)-Number(a.baselineGroup));
  const pairState=pairs.map(p=>groupOf.get(p.a.id)===groupOf.get(p.b.id));
  pairSvg.setAttribute('aria-label',pairState.filter(Boolean).length+' of '+pairs.length+' unordered remaining-team pairs have a connection path; '+pairState.filter(x=>!x).length+' do not.');
  pairs.forEach((p,i)=>{
   const x=(i%11)*20+2,y=Math.floor(i/11)*14+1,connected=pairState[i];
   const cell=el(pairSvg,'g',{'data-pair-connected':String(connected)});
   el(cell,'title',{},p.a.name+' / '+p.b.name+': '+(connected?'reachable':'no connection path'));
   el(cell,'rect',{x,y,width:15,height:10,rx:1,fill:connected?'#b9d6f2':'none',stroke:connected?'none':'#e2c044','stroke-width':1.1});
   if(!connected){el(cell,'path',{d:'M'+(x+4)+' '+(y+2)+' L'+(x+11)+' '+(y+8)+' M'+(x+11)+' '+(y+2)+' L'+(x+4)+' '+(y+8),stroke:'#e2c044','stroke-width':1.2,fill:'none'});}
  });
  document.getElementById('hero-scenario').classList.toggle('scenario-removed',removed);
 } document.getElementById('scenario-toggle').addEventListener('click',()=>{removed=!removed;scenario()});scenario();
})();
