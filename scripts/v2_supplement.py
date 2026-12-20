import numpy as np,pandas as pd,json
from v2.data import docs,work,base
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig,ax=plt.subplots(figsize=(12,4))
ax.axis('off')
for y,title,steps in [(.72,'V1',['JPEG 64 + 4 B','IGBR · LM yok','0/1 knapsack','L veya PNG']),(.27,'V2',['L + 8 B','LM, LH faydası','MCKP / greedy','L, M veya H'])]:
    ax.text(.01,y,title,weight='bold',size=15)
    for j,name in enumerate(steps):
        x=.17+j*.23
        ax.text(x,y,name,ha='center',bbox=dict(boxstyle='round,pad=.7',fc='#e1f2ee',ec='#087468'))
        if j:ax.annotate('',(x-.085,y+.01),(x-.145,y+.01),arrowprops={'arrowstyle':'->'})
ax.set_title('Tam dosya üzerinden bütçeli karar · aday sıralı yolda M sonrası MH')
plt.savefig(docs/'architecture.png',dpi=300,bbox_inches='tight')
plt.close()
fig,axes=plt.subplots(1,2,figsize=(11,4))
for ax,ds in zip(axes,['ks','neu']):
    d=pd.read_csv(docs/(ds+'_metrics.csv'))
    a=d.query('mode=="clean" and seed==42 and budget==20').set_index('method')
    ref=json.loads((docs/(ds+'_choice.json')).read_text())['baseline']
    k='accuracy' if ds=='neu' else 'balanced'
    a.loc[['V2',ref,'Medium','Low','JPEG'],k].plot.bar(ax=ax,color=['#068573']+['#254b72']*4,rot=22,ylim=(0,1))
    ax.set_title(ds+' · '+k)
    pilot=pd.read_csv(docs/(ds+'_dev.csv'))
    s=pilot[pilot.budget==20].pivot(index='size',columns='method',values='policy_ms')
    s[['multiEntropy','pair','seq50','hybrid']].to_csv(docs/(ds+'_batch_ms.csv'))
    v=d.query('mode=="clean" and seed==42').copy()
    v['variable_ms']=v.bytes*.008*np.mean(1/np.array([.5,1,5,10,20]))
    v[['method','budget','bytes','variable_ms']].to_csv(docs/(ds+'_network.csv'),index=False)
    z=pd.read_csv(work/(ds+'_rows.csv'))
    assert z.violations.sum()==0 and (z.used<=z.limit).all()
    from v2.train import root
    import hashlib
    summary=[]
    for f in sorted((root/ds).glob('*/run.json')):
        r=json.loads(f.read_text())
        h=hashlib.sha256()
        for path in sorted(f.parent.rglob('*')):
            if path.is_file():h.update(path.relative_to(f.parent).as_posix().encode());h.update(hashlib.file_digest(path.open('rb'),'sha256').digest())
        summary.append(dict(name=r['name'],sha256=h.hexdigest(),features=r['n'],best=r['best'],fit=r['fit'],bytes=r['size']))
    pd.DataFrame(summary).to_csv(docs/(ds+'_checksums.csv'),index=False)
fig.suptitle('Ayrı görevler · %20 ek sınır · sıra 42')
plt.tight_layout()
plt.savefig(docs/'tasks.png',dpi=300)
