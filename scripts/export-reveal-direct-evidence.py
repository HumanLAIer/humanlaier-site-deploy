"""Reproduce the public advisory pair projection from exact retained archives.
No model, source decoding or private object key is published.
"""
import base64, collections, hashlib, json, pathlib, struct, sys, zipfile
def need(ok,m):
    if not ok: raise ValueError(m)
def sha(b): return hashlib.sha256(b).hexdigest()
def checked(path,digest):
    need(sha(pathlib.Path(path).read_bytes())==digest,'archive digest')
    z=zipfile.ZipFile(path);need(z.testzip() is None,'archive CRC');return z
def project(pair_path,audit_path):
    with checked(pair_path,'92bebfdae4d9a6b62342eb87ce51b2ba3cf9aa5728809df3f60256c58acfd43f') as z:
        raw=z.read('anchor-provenance.json');need(sha(raw)=='9c1558bef474a136b13c3e2b6547ccd324ae36931885f9aa20a75e1d6537a56c','pair member digest');d=json.loads(raw)
    with checked(audit_path,'aa412bcda3a907e82c9f92eb97a3fd9e49160b37d091f67a143575898b636bee') as z:
        aud=[json.loads(x) for x in z.read('observations.jsonl').splitlines()]
    ordinal=lambda x:int(x['frame_id'].split(':')[1])
    roster=sorted((x for x in aud if ordinal(x)!=4),key=lambda x:(ordinal(x),x['proposal_index']))
    need(len(roster)==302,'playable roster')
    rows=[];seen=set()
    for v in d['pairs']:
        i,j=v['sprites'];A,B=roster[i],roster[j]
        need(i<j and (i,j) not in seen,'unique causal pair');seen.add((i,j))
        need(A['observation_id']==v['before'] and B['observation_id']==v['after'] and [ordinal(A),ordinal(B)]==v['ordinals'] and [A['proposal_index'],B['proposal_index']]==v['indices'],'exact source pair identity')
        e=v['actual_pair'];need(e['decision']==v['decision'],'decision provenance');tiles=e.get('tiles',[])
        need(not tiles or [t['tile'] for t in tiles]==list(range(12)),'tile roster')
        n=sum({'unknown':0,'match':1,'conflict':2}[t['state']]*3**t['tile'] for t in tiles)
        flags={'unknown':0,'same_candidate':1,'change_candidate':2}[v['decision']]+(4 if tiles else 0)+(8 if 'previous' in v['kinds'] else 0)+(16 if 'prior_epoch_anchor' in v['kinds'] else 0)
        need(0<=n<3**12,'region encoding');rows.append(struct.pack('<HHB',i,j,flags)+n.to_bytes(3,'little'))
    out=b''.join(rows);need(len(out)==2384 and sha(out)=='3b6908f60fb34791f47529684424b388d38af5890dc1d970e364b4e42ed558c4','exact projection')
    return base64.b64encode(out).decode()
if __name__=='__main__':
    print(project(*sys.argv[1:]))
