/* Adapt only the existing, public Focused Fighters release. No private inputs. */
'use strict';
(() => {
  async function verified([path, digest], binary = false) {
    const url = new URL(path, location.origin);
    if (url.origin !== location.origin) throw Error('Unexpected replay origin');
    const res = await fetch(url, { mode:'same-origin', credentials:'omit', redirect:'error' });
    if (!res.ok) throw Error('Published replay unavailable');
    const data = await res.arrayBuffer();
    const sum = await crypto.subtle.digest('SHA-256', data);
    const hex = [...new Uint8Array(sum)].map(v=>v.toString(16).padStart(2,'0')).join('');
    if (hex !== digest) throw Error('Published replay changed. Reload to check for an update.');
    return binary ? data : JSON.parse(new TextDecoder().decode(data));
  }
  const highlights = [
    [/\bfive packs? or ten packs?\b/i,'Five packs or ten?'],
    [/\btop up or continue\b/i,'Top up or continue?'],
    [/\bchoose ten of your favourite numbers/i,'Choosing ten numbers'],
    [/\bwant to auction\b/i,'Auction proposed'],
    [/\bnot (?:not )?start with one dollar/i,'$1 opening bid ruled out'],
    [/\bcannot see your comment/i,'Comment missing'],
    [/\blast order/i,'Last call for orders']
  ];
  const bounds = (quad, width, height) => {
    const axis = n => quad.filter((_,i)=>i%2===n).map(v=>Math.min(1,Math.max(0,v/(n?height:width))));
    const xx=axis(0), yy=axis(1), x=Math.min(...xx), y=Math.min(...yy);
    return [x,y,Math.max(...xx)-x,Math.max(...yy)-y];
  };
  async function spriteCropper(file, spec) {
    const b = await verified(file,true);
    const bitmap = await createImageBitmap(new Blob([b],{type:'image/webp'}));
    const canvas = document.createElement('canvas');
    const {cols,w,h}=spec;
    canvas.width=w; canvas.height=h;
    const ctx=canvas.getContext('2d');
    return {
      get(i) {
        ctx.clearRect(0,0,w,h);
        ctx.drawImage(bitmap,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,w,h);
        return canvas.toDataURL('image/png');
      },
      close(){bitmap.close();}
    };
  }
  window.loadPublishedReplay = async function loadPublishedReplay() {
    // Reuse the very same reader and source pins as the published four-ticker review.
    await Promise.all([import('../reveal/reveal-core.js'),import('../reveal/reveal-tickers.js')]);
    await import('../reveal-tickers/tape-core.js');
    await import('../focused-fighters/core.js');
    const F=window.HLFocusedFighters, C=window.HLRevealCore;
    const assets=Object.entries(F.ASSETS);
    const [video,comparison,projection,tickers,candidates,roles,continuity,multipart,speech,babel,peer]=
      await Promise.all([...assets.slice(0,7),[F.MULTIPART_PATH,F.MULTIPART_PIN],
        [F.SPEECH_PATH,F.SPEECH_PIN],[F.BABEL_PATH,F.BABEL_PIN],[F.BABEL_PEER_PATH,F.BABEL_PEER_PIN]]
        .map(item=>verified(item)));
    const model=F.multipart(F.model(video,comparison,projection,tickers,candidates,roles,continuity),multipart);
    const selections=F.fullSpeech(model,comparison,speech);
    const review=F.babelReview(model,comparison,selections,null,babel,peer);
    const parts=model.parts.map(p=>({part:p.index, start:p.offset/F.RATE,
      end:(p.offset+p.sourceFrames)/F.RATE, origin:p.pcmOriginMediaSeconds,src:p.url,
      sourcePartSha256:p.sourcePartSha256, sourcePcmSha256:p.sourcePcmSha256,mediaSha256:p.sha256}));
    const rows=[],baseline=[],boxes={};
    for (const [i,c] of model.clips.entries()) {
      const start=c.globalStartFrame/F.RATE, end=c.globalEndFrame/F.RATE;
      const raw=comparison.clips[i].outputs['1'];
      baseline.push({start,end,text:raw.text});
      const text=review.rows.get(c.id).display.trim();
      if(!text || !selections.get(c.id).available)continue;
      const id='voice-'+c.id;
      rows.push({id,kind:'speech',layer:'informed',title:'Host',text,start,end,timing:'approximate',detail:{seekSeconds:start}});
      const match=highlights.find(([pattern])=>pattern.test(text));
      if (match) rows.push({id:'highlight-'+c.id,kind:'commercial',title:match[1],text,start,end,
        timing:'approximate',layer:'speech',related:[id],detail:{seekSeconds:start}});
    }
    // A single named frame has its own display duration. Never extend it to the next sample.
    const globalTime=(part,t)=>Math.max(parts[part].start,parts[part].start+t-parts[part].origin);
    for (const ref of model.references.values()) {
      if(!ref.name)continue;
      const frame=model.framesByPart.get(ref.part).find(f=>f.ordinal===ref.ordinal);
      const start=globalTime(ref.part,frame.time),end=globalTime(ref.part,frame.time+frame.duration);
      rows.push({id:'frame-'+ref.id,kind:'card',title:ref.name,text:'',start,end,
        layer:'visual',timing:'verified',detail:{seekSeconds:globalTime(ref.part,C.seekTarget(frame)),singleFrame:true}});
    }
    const crop=await spriteCropper(assets[7],candidates.thumbs);
    const part=model.incumbentPart, seen=new Map(projection.frames.map(f=>[f.ordinal,f]));
    try {
      for (const chain of model.view.focus.commercial) {
        const samples=chain.history,first=seen.get(samples[0].ordinal),last=seen.get(samples.at(-1).ordinal);
        const id='track-'+chain.chainId, start=globalTime(part,first.time), end=globalTime(part,last.time+last.duration);
        const names=[...new Set(samples.flatMap(s=>s.labels.map(l=>l[2])))];
        const image=crop.get(samples[0].thumb);
        boxes[id]=samples.map(s=>{
          const frame=seen.get(s.ordinal), quad=frame.boxes[s.index].quad;
          return [globalTime(part,frame.time), ...bounds(quad,projection.width,projection.height)];
        }).filter(b=>b[3]>0 && b[4]>0);
        rows.push({id,kind:'card',title:names.length===1?names[0]:names[0]+' ?',text:'',start,end,
          image,layer:'visual',timing:'verified',detail:{seekSeconds:globalTime(part,C.seekTarget(first)),image,
            singleFrame:samples.length===1, alternatives:names.slice(1)}});
      }
    } finally {crop.close();}
    rows.sort((a,b)=>a.start-b.start);
    return {duration:model.totalFrames/F.RATE,session:video.sessionId,media:{title:'Focused Fighters',parts},
      rows,baseline,boxes,publicOnly:true};
  };
})();
