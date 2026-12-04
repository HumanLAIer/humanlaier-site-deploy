"""Export only the existing primary presentation index; no commercial inference."""
import gzip, hashlib, json, sys, zipfile
from pathlib import Path

ARCHIVE = 'affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474'
SOURCE = 'cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827'

def sha(b):
    return hashlib.sha256(b).hexdigest()

def export(archive):
    assert sha(archive.read_bytes()) == ARCHIVE
    result = []
    with zipfile.ZipFile(archive) as z:
        plan = json.loads(z.read('plan.json'))
        assert len(plan) == 57 and z.testzip() is None
        for i, item in enumerate(plan):
            b = z.read(f'object-{i:03}.bin')
            assert len(b) == item['bytes'] and sha(b) == item['sha256']
        for chunk, (a,b) in enumerate(((38,40),(46,48),(54,56))):
            fresh = json.loads(z.read(f'object-{a:03}.bin'))
            graph = json.loads(gzip.decompress(z.read(f'object-{b:03}.bin')))
            assert graph['source_sha256'] == SOURCE and graph['sale_claims'] == 0
            raw = {(r['frame_id'],r['proposal_index']):r for r in graph['timeline']['raw']}
            epochs = {(r['frame_id'],r['proposal_index']):r for r in graph['epochs']['records']}
            timeline = {r['frame_id']:r for r in graph['timeline']['observations']}
            assert len(timeline) == len(fresh['frames']) == 64
            assert len(raw) == len(epochs) == sum(len(r['boxes']) for r in fresh['frames'])
            for r in fresh['frames']:
                fr = r['frame']; key = fr['id']; tr = timeline[key]
                assert fr['sourceSha256'] == SOURCE and fr['decodedTimeBase'] == '1/90000'
                assert fr['decodedPts'] == fr['pts'] == tr['pts'] and fr['ordinal'] == tr['ordinal']
                assert r['detector_status'] == 'completed' and tr['all_proposals'] == len(r['boxes'])
                primary = []
                for idx, _ in enumerate(r['boxes']):
                    e, v = epochs[(key,idx)], raw[(key,idx)]
                    assert e['source_sha256'] == SOURCE and e['pts'] == fr['pts']
                    assert e['commercial_status'] == 'unknown' and e['physical_identity'] == 'unresolved'
                    assert v['content_epoch'] == e['content_epoch'] and v['geometry_track'] == e['geometry_track']
                    assert type(v['primary_candidate']) is bool and v['raw_observation_retained'] is True
                    if v['primary_candidate']:
                        primary.append((idx,e['content_epoch'],e['geometry_track']))
                assert len(primary) == bool(r['boxes'])
                if primary:
                    assert tr['state'] == 'observed' and tr['commercial_status'] == 'unknown'
                    assert tr['proposal_index'] == primary[0][0] and tr['content_epoch'] == primary[0][1]
                else:
                    assert tr['state'] == 'no_detection' and tr['proposal_index'] is None
                result.append([chunk,fr['ordinal'],fr['pts']-135000,len(r['boxes']),list(primary[0]) if primary else None])
    assert len(result)==192 and sum(x[3] for x in result)==303 and sum(x[4] is not None for x in result)==180
    return {'schema':'hl-reveal-primary-review-v1','archiveSha256':ARCHIVE,'sourceSha256':SOURCE,'commercialStatus':'unknown','rows':result}

if __name__=='__main__':
    assert len(sys.argv)==3, 'usage: export-reveal-primary.py verified-readback.zip output.json'
    Path(sys.argv[2]).write_text(json.dumps(export(Path(sys.argv[1])),separators=(',',':'))+'\n')
