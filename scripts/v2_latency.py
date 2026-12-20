from backend.research import info, batch, docs, pd
from time import perf_counter

rows = []
for ds in ["ks", "neu"]:
    for i in range(4):
        t = perf_counter()
        data = batch(ds, "V2", 20, 5, i * 20, None, False, False)
        rows.append(
            dict(
                ds=ds,
                run=i,
                wall_ms=(perf_counter() - t) * 1000,
                infer_ms=data[0]["elapsed"],
                used=data[0]["used"],
                limit=data[0]["limit"],
            )
        )
    print(rows[-1])
pd.DataFrame(rows).to_csv(docs / "latency.csv", index=False)
