# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Shared loading and feature code. Real data only; see ../DATA.md for sources."""
import numpy as np, pandas as pd, os
REF=os.environ.get("MUNSIT_DATA","../data/raw")
COLS=["p","kw","rpm","w","f","fines"]
def load_sag():
    fs=[f"{REF}/sag_data_{k}.csv" for k in("train","test")]
    d=pd.concat([pd.read_csv(f,parse_dates=["Time"],index_col=0) for f in fs]); d.columns=COLS
    d=d[~d.index.duplicated()].asfreq("min")
    d.loc[d.rpm>12,"rpm"]=np.nan                       # one impossible speed spike in the source
    return d.interpolate(limit=5)
LAGS=(1,3,5,10,15,20,30)
def features(d):
    """Only past and present values. Names are used again by the browser code."""
    x={}
    for c in COLS:
        x[c]=d[c]
        for k in LAGS: x[f"{c}_d{k}"]=d[c]-d[c].shift(k)
        x[f"{c}_m10"]=d[c].rolling(10).mean(); x[f"{c}_s10"]=d[c].rolling(10).std(ddof=0)
        x[f"{c}_m30"]=d[c].rolling(30).mean()
    return pd.DataFrame(x)
