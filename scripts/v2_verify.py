"""Verify local manifests without retraining or touching the evaluation lock."""
import hashlib,json
from pathlib import Path
import pandas as pd
from v2.data import docs,work
from v2.train import TabularPredictor,root
for path,digest in json.loads((docs/'lock.json').read_text()).items():
    with open(path,'rb') as stream:
        assert hashlib.file_digest(stream,'sha256').hexdigest()==digest,path
for ds in ['neu','ks']:
    records=json.loads((docs/(ds+'_models.json')).read_text())
    for row in records:
        m=TabularPredictor.load(str(root/ds/row['name']))
        assert m.model_best==row['best']
    results=pd.read_csv(work/(ds+'_rows.csv'))
    assert (results.used<=results.limit).all()
    print(ds,len(records),'predictors,',len(results),'records verified')
