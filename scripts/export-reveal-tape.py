"""Reproduce a public candidate-only projection from exact retained audit and catalogue.
No model execution. Thumbnails are masked crops of already published source pictures,
not reference-gallery photos. All decoded RGB bytes checked against retained source.
"""
import base64, gzip, hashlib, io, json, math, pathlib, sqlite3, struct, subprocess, sys, zipfile, zlib
from PIL import Image, ImageDraw

P = pathlib.Path
SRC = 'cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827'
MEDIA = 'bb099eaa5d8698d490a636550f5c8bff008b3087981dacf514ed3e5ddf13c7bc'
AUDIT = 'aa412bcda3a907e82c9f92eb97a3fd9e49160b37d091f67a143575898b636bee'
ARCHIVE = 'affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474'
GLOBAL_ZIP = 'a5a5ba55e324e8fb27a50c2b4b778bd02753a9d93283165ce4425a49027c3ba4'
OLD_ZIP = 'e25c8c6bcb5abff6423e031a272760e90c30ae68b2c7635152a8b4bcdb44c791'
DB_SHA = 'b2128b91ef652fa8202538cab365dd24177758ee0f4e3b6880890604c545a462'
GLOBAL_SHA = 'bc1b1bb5ac4297763c2f60551fd9896e4d3817b90e2af6d238659ba7928a00c0'
OLD_SHA = 'f81a4e0c8ce9527defc77d62ba9a2f86e20163858fa344fb267605a56360ad75'
ORDER_SHA = '680807afb5678c86b69675a4f5641a2deadf2c6468f86cd6a40bb37de85ee265'
ENJA_SHA = 'd5e32635a9634b9350fb1bdda03a28321773bd1a427de74db18156e8c0cfdde9'
SHEET_COLS,W,H=16,48,68

def sha(b): return hashlib.sha256(b).hexdigest()
def file_sha(p):
    with open(p,'rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def checked_zip(p,digest):
    assert file_sha(p)==digest, f'archive identity: {p.name}'
    z=zipfile.ZipFile(p); assert z.testzip() is None; return z
def checked_member(z,name,digest):
    b=z.read(name); assert sha(b)==digest, name; return b
def canon(v): return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()+b'\n'
def roster(global_doc,old_doc):
    assert global_doc['schema']=='pokedex-global-reference-eligibility-v2' and old_doc['schema']=='pokedex-duplicate-direct-eligibility-v1'
    assert global_doc['catalogue_sha256']==old_doc['catalogue_sha256']==DB_SHA
    assert global_doc['active_bank_sha256']==old_doc['bank_sha256']=='01906a1d9b8a1d44e6428e918202e21b3c59a4f4de36a144bfd2de362fd5e4ea'
    assert global_doc['print_index_fields']==['asset_sha256','set','card','eligibility_provenance']
    direct={r[0]:r for r in global_doc['print_index']}; assert len(direct)==len(global_doc['print_index'])==238401
    assert not direct.keys() & {r[0] for r in global_doc['quarantine']}
    historical=sorted(old_doc['print_index']); assert [r[0] for r in historical]==list(range(73676))
    old=[r[1] for r in historical]; assert len(set(old))==73676
    assert all(r[2:4]==direct[r[1]][1:3] for r in historical)
    assert sha('\n'.join(old).encode())=='c40ea8cb19fc4abf6c9d2b796571d6a735046e1edd0ebcf278127134f5e2eef7'
    assets=old+sorted(direct.keys()-set(old)); assert sha('\n'.join(assets).encode())==ORDER_SHA
    enja=[r[0] for r in historical if r[2].split('/')[0] in ('english','japanese')]; assert len(enja)==63868 and sha(struct.pack('<'+'q'*len(enja),*enja))==ENJA_SHA
    return assets,set(enja),direct

def frame_roster(archive):
    rows={}
    with checked_zip(archive,ARCHIVE) as z:
        plan=json.loads(z.read('plan.json')); assert len(plan)==57
        for i,x in enumerate(plan):
            b=z.read(f'object-{i:03}.bin'); assert len(b)==x['bytes'] and sha(b)==x['sha256']
        for chunk, i in enumerate((38,46,54)):
            d=json.loads(z.read(f'object-{i:03}.bin'))
            for f in d['frames']:
                fr=f['frame']; assert fr['sourceSha256']==SRC and fr['decodedTimeBase']=='1/90000'; n=fr['ordinal']; assert n not in rows
                rows[n]=(chunk,fr,f['boxes'])
    assert len(rows)==192 and sum(len(r[2]) for r in rows.values())==303
    return rows

def export(input_dir,root,audit,archive):
    with checked_zip(input_dir/'HL188_Pokedex_GlobalEligibility_ReviewedOthers_20261201.zip',GLOBAL_ZIP) as z:
        gd=json.loads(gzip.decompress(checked_member(z,'global-eligibility-v2/global-reference-eligibility.json.gz',GLOBAL_SHA)))
    with checked_zip(input_dir/'HL188_Pokedex_Resolved73676_ReviewQueue_20261201.zip',OLD_ZIP) as z:
        od=json.loads(gzip.decompress(checked_member(z,'pokedex-v1-resolved73676/reference-eligibility.json.gz',OLD_SHA)))
    assets, enja, direct=roster(gd,od)
    with checked_zip(input_dir/'HL188_Original_Localized_Catalogue_15175774207.zip','3fefa61d3efe847688c4b756f93f2390583f23ba29f12b29a8ea918f0268f3c1') as z:
        db=input_dir/'localized.sqlite'
        if not db.exists(): z.extract('localized.sqlite',input_dir)
        assert file_sha(db)==DB_SHA
    rows=frame_roster(archive)
    with checked_zip(audit,AUDIT) as z:
        r=json.loads(z.read('receipt.json')); a=z.read('observations.jsonl'); assert sha(a)==r['observations_sha256']=='1fa07c9cad29e3658de19e34c02e5b6e080e4cf3d1c49547065e9fdc27a90409'
        assert r['status']=='PASS' and r['verified_observations']==303 and r['identity_acceptances']==0
        aud=[json.loads(x) for x in a.splitlines()]
    c=sqlite3.connect('file:'+str(db)+'?mode=ro&immutable=1',uri=True)
    labels=[]; by_asset={}; out=[]; seen=set(); agrees=0
    def label(s,scope):
        row=s['top_row']; asset=s['top_asset']; assert 0<=row<len(assets) and assets[row]==asset and (scope=='global' or row in enja)
        if asset not in by_asset:
            a,st,card,provenance=direct[asset]; assert a==asset
            x=c.execute('select name,english_name,printed_number,language from base where set_id=? and card_id=?',(st,card)).fetchone(); assert x and x[0] and x[3]
            name,en,num,lang=x; by_asset[asset]=len(labels); labels.append([asset,row,en or name,num,st,card,lang,name,provenance])
        return by_asset[asset]
    for r in aud:
        n=int(r['frame_id'].split(':')[1]); idx=r['proposal_index']; chunk,fr,boxes=rows[n]
        assert r['frame_id']==fr['id'] and 0<=idx<len(boxes) and (n,idx) not in seen and r['identity_status']=='unresolved'
        assert r['observation_id']==sha(json.dumps([SRC,fr['id'],idx],separators=(',',':')).encode())
        seen.add((n,idx)); e=label(r['enja'],'enja'); g=label(r['global'],'global'); agrees+=e==g; assert r['top_asset_agrees']==(e==g)
        out.append([chunk,n,idx,e,g,None])
    out.sort(key=lambda x:(x[1],x[2])); assert seen=={(n,i) for n,r in rows.items() for i in range(len(r[2]))} and agrees==181
    proj=json.loads((root/'streaming-demo/reveal/projection.json').read_text()); assert proj['sourceSha256']==SRC and proj['mediaSha256']==MEDIA and len(proj['frames'])==191
    media=root/'streaming-lab/nine-tickers-nov22/part-2.mp4'; assert file_sha(media)==MEDIA
    # Decode exactly the already qualified presented frames; no acquisition or inference.
    retained={}; d=json.loads((root/'scripts/reveal-retained-input.json').read_text())
    for ch in d['chunks']:
        b=zlib.decompress(base64.b64decode(ch['payload'])); assert sha(b)==ch['sha256']; pos=0
        for _ in range(64):
            n,t=struct.unpack_from('<HI',b,pos); h=b[pos+6:pos+38].hex(); count=b[pos+38]; pos+=39+27*count; retained[n]=(t,h,count)
        assert pos==len(b)
    def combine(xs): return xs[0] if len(xs)==1 else '('+combine(xs[:len(xs)//2])+'+'+combine(xs[len(xs)//2:])+')'
    frames=proj['frames']; expression=combine([f"eq(n\\,{f['playbackOrdinal']})" for f in frames]);
    nthumb=sum(len(f['boxes']) for f in frames); assert nthumb==302
    sprite=Image.new('RGB',(SHEET_COLS*W,math.ceil(nthumb/SHEET_COLS)*H),(9,25,37))
    by_key={(r[1],r[2]):r for r in out}; k=0
    cmd=['ffmpeg','-nostdin','-v','error','-threads','1','-i',str(media),'-map','0:v:0','-an','-filter_threads','1','-vf','select='+expression+',format=rgb24','-fps_mode','passthrough','-c:v','rawvideo','-threads','1','-frames:v',str(len(frames)),'-f','rawvideo','pipe:1']
    with subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE) as proc:
        for f in frames:
            raw=proc.stdout.read(640*1280*3); n=f['ordinal']; t,h,count=retained[n]; assert len(raw)==640*1280*3 and sha(raw)==h and f['playbackTicks']==t+8370 and count==len(f['boxes'])
            im=Image.frombytes('RGB',(640,1280),raw)
            for i,b in enumerate(f['boxes']):
                q=list(zip(b['quad'][::2],b['quad'][1::2])); x=max(0,math.floor(min(p[0] for p in q))); y=max(0,math.floor(min(p[1] for p in q))); xx=min(640,math.ceil(max(p[0] for p in q))); yy=min(1280,math.ceil(max(p[1] for p in q))); assert x<xx and y<yy
                crop=im.crop((x,y,xx,yy)); mask=Image.new('L',crop.size,0); ImageDraw.Draw(mask).polygon([(a-x,b-y) for a,b in q],fill=255)
                crop=Image.composite(crop,Image.new('RGB',crop.size,(9,25,37)),mask); crop.thumbnail((W,H),Image.Resampling.LANCZOS)
                sprite.paste(crop,((k%SHEET_COLS)*W+(W-crop.width)//2,(k//SHEET_COLS)*H+(H-crop.height)//2)); by_key[n,i][5]=k; k+=1
        assert not proc.stdout.read(1); assert proc.wait()==0,proc.stderr.read().decode()
    assert k==302 and [x[:3] for x in out if x[5] is None]==[[0,4,0]]
    buf=io.BytesIO();sprite.save(buf,format='WEBP',quality=42,method=4); jpg=buf.getvalue()
    result={'schema':'hl-reveal-tape-candidates-v1','sourceSha256':SRC,'mediaSha256':MEDIA,'auditSha256':AUDIT,'archiveSha256':ARCHIVE,'globalEligibilitySha256':GLOBAL_SHA,'historicalEligibilitySha256':OLD_SHA,'catalogueSha256':DB_SHA,'globalOrderSha256':ORDER_SHA,'identity':'unresolved','commercial':'unknown','catalogueLabels':labels,'observations':out,'coverage':{'sourceFrames':192,'retainedProposals':303,'presentedProposals':302,'scopeAgreements':181,'scopeDisagreements':122,'rowBindings':606},'thumbs':{'sha256':sha(jpg),'bytes':len(jpg),'cols':SHEET_COLS,'w':W,'h':H,'count':302,'kind':'observed-source-crop'}}
    (root/'scripts/reveal-tape-candidates.json').write_bytes(canon(result))
    (root/'scripts/reveal-tape-thumbs.webp').write_bytes(jpg)
    print(json.dumps({'observations':len(out),'uniqueAssets':len(labels),'agrees':agrees,'rowBindings':606,'thumbs':k,'spriteBytes':len(jpg),'dataSha256':file_sha(root/'scripts/reveal-tape-candidates.json'),'thumbSha256':sha(jpg),'modelCalls':0}))

if __name__=='__main__':
    assert len(sys.argv)==5, 'usage: export-reveal-tape.py input-dir root packet-audit.zip readback.zip'
    export(*map(P,sys.argv[1:]))
