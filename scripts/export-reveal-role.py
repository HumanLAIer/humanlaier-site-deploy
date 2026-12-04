"""Reproduce advisory projection from immutable role-study archive."""
import hashlib,json,sys,zipfile
from pathlib import Path
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
    if not ok:raise ValueError(msg)
def canon(x):return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def run(path):
    need(sha(Path(path).read_bytes())=='8ba3ca24c28df6aa8baa922dc52be88f4cbfcc8245203d93f566851a030cb7a5','exact original artifact')
    with zipfile.ZipFile(path) as z:
        need(z.testzip() is None and set(z.namelist())=={'role-regressions.json','role-study.json'},'archive closure')
        b=z.read('role-study.json');proof=json.loads(z.read('role-regressions.json'))
    need(sha(b)=='2f9dbbc1ba3722f63c64d0b58643a2d587547f4ee3ae11645486abfc6a2377ac' and proof['status']=='PASS' and len(proof['passed'])==13,'verified original study')
    v=json.loads(b)
    need(v['status']=='PASS' and v['source']=='cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827' and v['strict_production_gate']=='BLOCK' and all(v[k]==0 for k in ('actual_suppressed','model_calls','new_sampling','identity_acceptances','commercial_claims')),'advisory only')
    rows=sorted(v['rows'],key=lambda r:(r['chunk'],r['ordinal'],r['proposal_index']))
    need(len(rows)==303 and [r['sprite_index'] for r in rows if r['sprite_index'] is not None]==list(range(302)),'exact playable roster')
    origin=rows[0]['pts'];roster=[[r['chunk'],r['ordinal'],r['proposal_index'],r['sprite_index'],r['pts']-origin] for r in rows]
    need(origin==135000 and sha(canon(roster))=='43db887111d3f8c1f006407e780e14ae6e16b5516dca83187e3cbf0f7bcbf94a','source clock binding')
    for r in rows:
        d=r['decision'];need(d['actual_suppressed'] is False and d['commercial_status']=='unknown' and d['physical_identity']=='unresolved','no promoted claims')
    codes=''.join('P' if r['decision']['priority'] else 'B' if r['decision']['role']=='background_review_candidate' else 'U' for r in rows)
    doc={"actualSuppressed":0,"candidateSha256":"294cbae2735d1b145a9b6a450d6e9830054630cce182c5f91f9101cd70facc65","commercial":"unknown","identity":"unresolved","mediaSha256":"bb099eaa5d8698d490a636550f5c8bff008b3087981dacf514ed3e5ddf13c7bc","policy":"geometry-or-registered-activity-advisory-v1","roleArtifactSha256":"8ba3ca24c28df6aa8baa922dc52be88f4cbfcc8245203d93f566851a030cb7a5","roleCodes":"","roleStudySha256":"2f9dbbc1ba3722f63c64d0b58643a2d587547f4ee3ae11645486abfc6a2377ac","rosterSha256":"43db887111d3f8c1f006407e780e14ae6e16b5516dca83187e3cbf0f7bcbf94a","schema":"hl-reveal-advisory-roles-v1","sourceArchiveSha256":"affb5ab01ecf04bf16a7c8f23a05069d7f782e0b0bc840d542fc18f7daa56474","sourceOriginPts":135000,"sourceSha256":"cdf7c1245b2e2ef2ceb3c668dfdad04a8468b2752eaeded1c482a1aea2dd5827","timebase":"1/90000"}
    doc['roleCodes']=codes
    data=canon(doc)+b'\n'
    need(sha(data)=='8197fc296a316508ee1f2cf404839fa7cb5ffd81645bff72f1d1ab0d3deb3704','exact reproducible projection')
    return data
if __name__=='__main__':Path(sys.argv[2]).write_bytes(run(sys.argv[1]))
