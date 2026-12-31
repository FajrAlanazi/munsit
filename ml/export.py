# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Final overload model, browser export, replay segments. Every replay segment is from test days."""
import numpy as np,pandas as pd,json,joblib,os
from common import *
from collections import defaultdict
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.model_selection import StratifiedGroupKFold,cross_val_predict
from sklearn.metrics import *
os.makedirs("../site/data",exist_ok=True)
def trees(m):
    T=[]
    for it in m._predictors:
        n=it[0].nodes;T.append([[int(a) if not l else -1,round(float(t),13) if not l else round(float(v),7),int(L),int(R)] for a,t,L,R,l,v in zip(n["feature_idx"],n["num_threshold"],n["left"],n["right"],n["is_leaf"],n["value"])])
    return dict(base=float(np.ravel(m._baseline_prediction)[0]),trees=T)
# ---- overload model (Escondida SAG-5)
z=np.load(f"{REF}/matrices.npz");X=z["matriz_a"];y=z["matriz_b"].ravel().astype(int);n=len(X);R=np.round(X,6);d=defaultdict(list)
for i in range(n):
    for t in range(30):d[R[i,t].tobytes()].append(i)
p=list(range(n))
def f(a):
    while p[a]!=a:p[a]=p[p[a]];a=p[a]
    return a
for v in d.values():
    for a in v[1:]:p[f(a)]=f(v[0])
g=np.array([f(i) for i in range(n)])
def feats(X):
    a=[X[:,-1],X[:,0],X.mean(1),X.std(1),X.min(1),X.max(1),X[:,-5:].mean(1)-X[:,:5].mean(1),X[:,-1]-X[:,-6],X[:,-6]-X[:,-11],X[:,-1]-X[:,-3]]
    t=np.arange(30)-14.5;a.append((X*t[None,:,None]).sum(1)/(t**2).sum());return np.round(np.concatenate(a,1),8)+0.  # no splits on floating point noise
F=feats(X);tr,te=next(StratifiedGroupKFold(5,shuffle=True,random_state=42).split(F,y,g));best=None
for it,lf,ms in((120,7,100),(200,15,60),(400,31,40)):
    m=HistGradientBoostingClassifier(max_iter=it,learning_rate=.06,max_leaf_nodes=lf,min_samples_leaf=ms,l2_regularization=5,random_state=42,early_stopping=False)
    s=cross_val_predict(m,F[tr],y[tr],groups=g[tr],cv=StratifiedGroupKFold(5,shuffle=True,random_state=7),method="predict_proba")[:,1];a=average_precision_score(y[tr],s);print(it,lf,"cv PR-AUC",round(a,3),flush=True)
    if best is None or a>best[0]:best=(a,m,s)
a,m,s=best;P,Rr,T=precision_recall_curve(y[tr],s);th=float(T[np.argmax((2*P*Rr/(P+Rr+1e-12))[:-1])]);m.fit(F[tr],y[tr]);q=m.predict_proba(F[te])[:,1];h=q>=th
tn,fp,fn,tp=confusion_matrix(y[te],h).ravel()
OV=dict(algorithm="Histogram Gradient Boosting",iterations=m.n_iter_,accuracy=accuracy_score(y[te],h),precision=precision_score(y[te],h),recall=recall_score(y[te],h),f1=f1_score(y[te],h),pr_auc=average_precision_score(y[te],q),roc_auc=roc_auc_score(y[te],q),cv_pr_auc=a,tp=int(tp),fp=int(fp),fn=int(fn),tn=int(tn),threshold=th,train=len(tr),test=len(te));print("FINAL OVERLOAD",{k:(round(v,3) if isinstance(v,float) else v) for k,v in OV.items()})
rng=np.random.default_rng(5);pk=np.r_[rng.choice(np.where(y[te]==1)[0],40,replace=False),rng.choice(np.where(y[te]==0)[0],80,replace=False)];rng.shuffle(pk)
json.dump(dict(model=trees(m),threshold=th,windows=[dict(x=np.round(X[te][i],12).tolist(),y=int(y[te][i]),py=float(q[i])) for i in pk]),open("../site/data/overload.json","w"),separators=(",",":"))
# ---- early warning + forecasts
J=joblib.load("warning.joblib");W=json.load(open("out_warning.json"));C=J["cols"];df=load_sag();r=df.p.rolling(5).mean()
par=pd.read_pickle("parity.pkl");XX=par[C]
json.dump(dict(cols=C,threshold=W["models"][J["name"]]["threshold"],warn=trees(J["clf"]),p15=trees(J["reg"]["p"]),kw15=trees(J["reg"]["kw"]),parity=dict(x=np.round(XX.values[:60],9).tolist(),warn=J["clf"].predict_proba(XX)[:60,1].tolist(),p15=J["reg"]["p"].predict(XX)[:60].tolist())),open("../site/data/warning.json","w"),separators=(",",":"))
# ---- choose replay segments on test days
td=[pd.Timestamp(x) for x in W["test_days"]];on=(df.kw>5)&(df.rpm>5);sol=df.f/(df.f+df.w)
def find(score,L,excl=()):
    s=score.rolling(L).mean();ok=on.rolling(L+40).min()==1;ok&=df.index.normalize().isin(td)&((df.index-pd.Timedelta(minutes=L+40)).normalize()==df.index.normalize());s=s.where(ok)
    for e in excl:s[e]=np.nan
    b=s.idxmax();return b-pd.Timedelta(minutes=L-1),s.max()
N=120
cal=-(r.diff(10).abs()/20+(r-5330).abs()/60+(sol-.72).abs()*30+(df.rpm-8.3).abs()*2+(df.f-2600).abs()/300)
seg={"normal":find(cal,N)[0],"incident":pd.Timestamp("2015-09-16 12:55")}
h=((sol>.753)&(df.f>1800)).astype(float);seg["density"]=find(h,60)[0]-pd.Timedelta(minutes=25)
lo=((df.rpm>8.6)&(r<5290)).astype(float)-(r-5200).clip(lower=0)/400;seg["overthrow"]=find(lo,60)[0]-pd.Timedelta(minutes=20)
seg["feedtrip"]=None
ft=(df.f<300)&(df.f.shift(3)>1800)&(df.kw>8)&on.shift(-20,fill_value=False);c=[t for t in ft[ft].index if t.normalize() in td];print("feed trips on test days",c[:20])
seg["feedtrip"]=(c[0]-pd.Timedelta(minutes=30)) if c else None
O={}
for k,t in seg.items():
    if t is None:continue
    s=df[t-pd.Timedelta(minutes=35):t+pd.Timedelta(minutes=N)].ffill();O[k]=dict(start=str(t),warm=35,rows=np.round(s[COLS].values,3).tolist());v=s.iloc[35:];print(k,t,"p",v.p.min().round(),v.p.max().round(),"kw",v.kw.mean().round(1),"rpm",v.rpm.mean().round(2),"solids",(v.f/(v.f+v.w)).mean().round(3),"f",v.f.min().round(),v.f.max().round(),"nan",int(v.isna().sum().sum()))
json.dump(O,open("../site/data/segments.json","w"),separators=(",",":"))
# false-alarm episodes on test days
day=df.index.normalize();XA=features(df);XA["p_m5"]=r;ok=XA.notna().all(axis=1)&on&day.isin(td)&(r<=5600);pr=pd.Series(J["clf"].predict_proba(XA[ok][C])[:,1],XA[ok].index);al=pr[pr>=W["models"][J["name"]]["threshold"]];ep=(al.index.to_series().diff()>pd.Timedelta("20min")).cumsum();fut=r[::-1].rolling(20).max()[::-1];tot=fa=0
for _,e in al.groupby(ep):
    tot+=1;fa+=not (r[e.index[0]:e.index[-1]+pd.Timedelta("20min")]>5600).any()
W["alarm_episodes"]=dict(total=tot,false=int(fa),test_days=len(td));print("episodes",W["alarm_episodes"])
A=json.load(open("out_overload.json"));RS=json.load(open("out_response.json"))
json.dump(dict(warning={k:v for k,v in W.items()},overload=dict(final=OV,compare=A["models"],leaky=A["leaky_random_split_extra_trees"],windows=A["n"],overloads=A["overloads"],groups=A["groups"]),response=RS,refs=dict(best_kwh_t=4.30,median_kwh_t=4.99)),open("../site/data/metrics.json","w"),indent=1)
