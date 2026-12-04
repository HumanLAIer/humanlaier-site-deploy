import zipfile, json, gzip, hashlib, collections, base64, zlib, struct
from pathlib import Path
import sys
assert len(sys.argv)==3, 'usage: export-reveal-retained.py VERIFIED_PRIVATE_READBACK_ZIP OUTPUT_JSON'
p=Path(sys.argv[1]); z=zipfile.ZipFile(p)
assert hashlib.sha256(p.read_bytes()).hexdigest()=='affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474'
plan=json.loads(z.read('plan.json')); assert len(plan)==57 and z.testzip() is None
for i,x in enumerate(plan):
 b=z.read(f'object-{i:03}.bin'); assert len(b)==x['bytes'] and hashlib.sha256(b).hexdigest()==x['sha256']
chunks=[]; counts=[]
for chunk,(a,b) in enumerate([(38,40),(46,48),(54,56)]):
 f=json.loads(z.read(f'object-{a:03}.bin')); t=json.loads(gzip.decompress(z.read(f'object-{b:03}.bin')))
 ep={(r['frame_id'],r['proposal_index']):r for r in t['epochs']['records']}; oc=collections.Counter(r['content_epoch'] for r in ep.values()); at={(r['frame_id'],r['proposal_index']):r for r in t['attention']['records']}; obs={(r['frame']['id'],r['proposal_index']):r for r in f['observations']}
 assert len(ep)==len(at)==len(obs)==sum(len(r['boxes']) for r in f['frames'])
 rows=[]
 for r in f['frames']:
  fr=r['frame']; assert fr['height']==1280 and fr['width']==640 and fr['sourceSha256']=='cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827' and fr['decodedTimeBase']=='1/90000' and fr['decodedPts']==fr['pts'] and fr['firstPtsSeconds']=='3/2'; assert r['detector_status']=='completed'
  boxes=[]
  for i,q in enumerate(r['boxes']):
   key=(fr['id'],i); e=ep[key]; o=obs[key]; v=at[key]; assert q==o['original_box'] and e['pts']==fr['pts'] and e['ordinal']==fr['ordinal'] and e['source_sha256']==fr['sourceSha256']; assert e['physical_identity']=='unresolved' and e['commercial_status']=='unknown'
   coords=[round(x*10) for pt in q['quad'] for x in pt]; assert len(coords)==8 and all(-32768<=x<=32767 for x in coords)
   # Raw geometry is rounded to a tenth of a native pixel for display only.
   # Flags single observation of this chunk-local appearance hypothesis, truncated/cutoff, boundary candidate/unknown (not truth).
   flags=int(oc[e['content_epoch']]==1)|int(q['cutOff'])<<1
   quality=v['optical'] or {}; Q=round(quality['q']*100) if quality.get('valid') and quality.get('q') is not None else -1
   boxes.append([coords,flags,round(q['confidence']*1000),e['geometry_track'],e['content_epoch'],Q])
  rows.append([fr['ordinal'],fr['pts']-135000,fr['rgbSha256'],boxes])
 counts.append([len(rows),sum(len(r[3]) for r in rows),sum(not r[3] for r in rows)])
 # binary payload fixed fields, little endian; preserve full hash bytes; box count and scope; compression only for transfer
 buf=bytearray()
 for ordinal,ticks,h,boxes in rows:
  buf+=struct.pack('<HI32sB',ordinal,ticks,bytes.fromhex(h),len(boxes))
  for coords,flags,score,track,epoch,Q in boxes:buf+=struct.pack('<8hBHHHi',*coords,flags,score,track,epoch,Q)
 encoded=base64.b64encode(zlib.compress(buf,9)).decode(); chunks.append({'chunk':chunk,'sha256':hashlib.sha256(buf).hexdigest(),'rows':len(rows),'payload':encoded})
 print('CHUNK',chunk,'length',len(encoded),'sha',chunks[-1]['sha256'],'counts',counts[-1]);# No payload dump to logs.
assert counts==[[64,121,2],[64,75,4],[64,107,6]]
Path(sys.argv[2]).write_text(json.dumps({'schema':'hl-reveal-retained-compact-v1','sourceSha256':'cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827','mediaSha256':'bb099eaa5d8698d490a636550f5c8bff008b3087981dacf514ed3e5ddf13c7bc','archiveSha256':'affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474','chunks':chunks},separators=(',',':'))+'\n')
