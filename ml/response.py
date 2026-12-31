# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""How fast does the load respond? Uses sudden feed trips and water steps (natural experiments)."""
import numpy as np,pandas as pd,json
from common import *
d=load_sag();r=d.rolling(3).mean();on=(d.kw>8)&(d.rpm>6.5)
def ev(cond,gap=60):
    o=[];l=None
    for t in cond[cond].index:
        if l is None or t-l>pd.Timedelta(minutes=gap):o.append(t)
        l=t
    return o
f=d.f;c=(f<300)&(f.shift(3)>1800)&on&on.shift(-12,fill_value=False);E=ev(c);A=[]
for t in E:
    w=d[t-pd.Timedelta('15min'):t+pd.Timedelta('30min')]
    if len(w)<46 or w.rpm[10:28].min()<6.5:continue
    a=t-pd.Timedelta('3min');pre=w.p[:12].mean();fp=w.f[:12].mean();lost=((fp-w.f[12:]).clip(lower=0)/60).cumsum();A.append((t,(w.p[12:]-pre).values,lost.values))
P=np.array([a[1] for a in A]);L=np.array([a[2] for a in A]);print("feed trips",len(A))
for k in(3,5,8,10,13,20,30):print(k,"min median dp",np.median(P[:,k]).round(1),"lost t",np.median(L[:,k]).round(0),"slope kPa/t",np.median(P[:,k]/L[:,k]).round(2))
k=10;s=(P[:,k]*L[:,k]).sum()/(L[:,k]**2).sum();rng=np.random.default_rng(0);bs=[(lambda i:(P[i,k]*L[i,k]).sum()/(L[i,k]**2).sum())(rng.integers(0,len(P),len(P))) for _ in range(2000)];print("kPa per tonne of feed withheld, 10 min",round(s,3),np.percentile(bs,[2.5,97.5]).round(3),"share falling",(P[:,k]<0).mean())
W={}
for sg in(1,-1):
    dw=r.w-r.w.shift(4);q=(sg*dw>120)&((r.f-r.f.shift(4)).abs()<60)&((r.rpm-r.rpm.shift(4)).abs()<.08)&on;B=[]
    for t in ev(q,40):
        w=d[t-pd.Timedelta('20min'):t+pd.Timedelta('30min')]
        if len(w)==51 and (w.f.max()-w.f.min())<250 and (w.rpm.max()-w.rpm.min())<.4:B.append(w.p.values-w.p[:14].mean())
    if len(B)>3:
        B=np.array(B);print("water step",sg,len(B),[float(np.median(B[:,20+k]).round(1)) for k in(0,5,10,15,25)])
        W[sg]=dict(n=len(B),dp=[float(np.median(B[:,20+k])) for k in(0,5,10,15,25)])
json.dump(dict(n=len(A),kpa_per_t=float(s),ci=[float(x) for x in np.percentile(bs,[2.5,97.5])],falling=float((P[:,k]<0).mean()),water=W),open("out_response.json","w"),indent=1)
sol=(d.f/(d.f+d.w))[on&(d.f>1500)];print("solids%",sol.describe(percentiles=[.05,.25,.5,.75,.95]).round(3).to_dict())
sp=(d.kw*1000/d.f)[on&(d.f>1500)];print("kWh/t",sp.describe(percentiles=[.05,.1,.25,.5,.75,.95]).round(2).to_dict())
print(d['2015-09-16 12:50':'2015-09-16 14:20'].iloc[::5].round(1).to_string())
import joblib;m=joblib.load('warning.joblib');X=features(d);X['p_m5']=d.p.rolling(5).mean();q=X['2015-09-16 12:45':'2015-09-16 14:14'];print(pd.Series(m['clf'].predict_proba(q[m['cols']])[:,1],q.index).round(2).iloc[::3].to_dict().values())
