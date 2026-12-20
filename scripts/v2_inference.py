"""Preselected primary check plus explicitly exploratory multiplicity analysis."""
import numpy as np, pandas as pd,json
from v2.data import work,docs
for ds in ['neu','ks']:
    df=pd.read_csv(work/(ds+'_decisions.csv'))
    v=df[df.method=='V2']
    y=v.y.values
    weights=np.where(y==1,894,110) if ds=='ks' else np.ones(len(y),int)
    rows=[]
    ref=json.loads((docs/(ds+'_choice.json')).read_text())['baseline']
    for name in [ref,'Low','Medium','JPEG','entropy/B','pair','tri','reg','rank','risk','seq50','noM','noCostOrder']:
        q=df[df.method==name]
        delta=((v.pred.values==y).astype(int)-(q.pred.values==y).astype(int))*weights
        h=np.bincount(v.block,weights=delta).astype(int)
        h=h[h!=0]
        if len(h)<=20:
            perm=np.array([0])
            for i in h:perm=np.r_[perm+i,perm-i]
            p=np.mean(abs(perm)>=abs(h.sum()))
        else:
            perm=np.random.default_rng(42).choice([-1,1],(10000,len(h)))@h
            p=(1+(abs(perm)>=abs(h.sum())).sum())/10001
        rows.append(dict(control=name,difference=delta.sum()/weights.sum(),p=p,clusters=len(h)))
    result=pd.DataFrame(rows).sort_values('p')
    result['holm']=(result.p*np.arange(len(rows),0,-1)).cummax().clip(upper=1)
    result.to_csv(docs/(ds+'_sensitivity.csv'),index=False)
    a=df[df.method=='Low']
    details=v.copy()
    details['first']=a.pred.values
    details['gain']=(v.pred.values==y).astype(int)-(a.pred.values==y).astype(int)
    details[details.gain!=0].to_csv(docs/(ds+'_errors.csv'),index=False)
    pd.crosstab(details.action,details.gain).to_csv(docs/(ds+'_transitions.csv'))
    m=pd.read_csv(docs/(ds+'_metrics.csv'))
    sub=m.query("method=='V2' and mode=='clean' and budget==20")
    r=pd.read_csv(docs/(ds+'_dev.csv'))
    print(ds,len(r),sub.balanced.tolist(),result[result.control==ref].to_dict('records'))
    print('AutoML',sum(i['fit'] for i in json.load(open(docs/(ds+'_models.json')))))
    print(m.query("method=='V2' and seed==42 and mode=='clean'")[['budget','balanced','avg']].round(4).to_string(index=False))
