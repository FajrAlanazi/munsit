# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Early warning on the real SAG mill: will bearing pressure pass 5,600 kPa within 15 minutes?
80/20 split by whole days; the replayed incident days are always in the test part."""
import numpy as np,pandas as pd,json,joblib
from common import *
from sklearn.ensemble import HistGradientBoostingClassifier,HistGradientBoostingRegressor,ExtraTreesClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import GroupKFold,cross_val_predict
from sklearn.metrics import *
LIM=5600.;H=15
INC=["2015-09-16","2015-10-27","2015-11-03","2015-11-12"]
d=load_sag();on=((d.kw>5)&(d.rpm>5)).astype(float).rolling(31).min()==1
X=features(d);m=d.p.rolling(5).mean();X["p_m5"]=m
fut=m[::-1].rolling(H).max()[::-1].shift(-1)
use=on&(m<=LIM)&fut.notna()&X.notna().all(axis=1)
Y=(fut>LIM).astype(int)
day=d.index.normalize();days=np.array(sorted(set(day[use])));rng=np.random.default_rng(42)
inc=[pd.Timestamp(x) for x in INC];rest=[x for x in days if x not in inc]
pos=Y[use].groupby(day[use]).sum()
# stratify by whether the day has any event, so both parts hold events
te=set(inc)
for g in([x for x in rest if pos.get(x,0)>0],[x for x in rest if pos.get(x,0)==0]):
    te|=set(rng.choice(np.array(g,dtype=object),max(0,round(len(g)*.2)-(len(inc)//2)),replace=False))
ist=pd.Series(day.isin(list(te)),index=d.index)
mins=d.index.hour*60+d.index.minute
edge=(mins<45)|(mins>=1440-H)              # purge: no window crosses a day boundary
tr=use&~ist&~edge;ts=use&ist&~edge
print("days",len(days),"test days",len(te),"train",tr.sum(),"test",ts.sum(),"pos",Y[tr].sum(),Y[ts].sum())
base=["p_m5"]+[c for c in X if c not in("p_m5",)]
g=day[tr].astype("int64").to_numpy()
C={"Logistic Regression":make_pipeline(StandardScaler(),LogisticRegression(max_iter=3000,class_weight="balanced",C=.05)),
"Extra Trees":ExtraTreesClassifier(200,min_samples_leaf=20,class_weight="balanced_subsample",n_jobs=2,random_state=42),
"Gradient Boosting":HistGradientBoostingClassifier(max_iter=150,learning_rate=.05,max_leaf_nodes=15,min_samples_leaf=200,l2_regularization=5,random_state=42)}
def rep(y,s,t):
    h=s>=t;tn,fp,fn,tp=confusion_matrix(y,h).ravel()
    return dict(accuracy=accuracy_score(y,h),balanced=balanced_accuracy_score(y,h),precision=precision_score(y,h),recall=recall_score(y,h),f1=f1_score(y,h),pr_auc=average_precision_score(y,s),roc_auc=roc_auc_score(y,s),tp=int(tp),fp=int(fp),fn=int(fn),tn=int(tn),threshold=float(t))
def best(y,s):
    P,R,T=precision_recall_curve(y,s);F=2*P*R/(P+R+1e-12);return T[np.argmax(F[:-1])]
out={"limit_kpa":LIM,"horizon_min":H,"days":len(days),"test_days":sorted(str(x.date()) for x in te),"train_minutes":int(tr.sum()),"test_minutes":int(ts.sum()),"train_pos":int(Y[tr].sum()),"test_pos":int(Y[ts].sum()),"models":{}}
for k,c in C.items():
    s=cross_val_predict(c,X[tr],Y[tr],groups=g,cv=GroupKFold(5),method="predict_proba")[:,1];t=best(Y[tr],s);cv=average_precision_score(Y[tr],s)
    c.fit(X[tr],Y[tr]);r=rep(Y[ts],c.predict_proba(X[ts])[:,1],t);r["cv_pr_auc"]=cv;out["models"][k]=r;print(k,{a:round(b,3) for a,b in r.items()},flush=True)
# simple rule a control room could use without AI: straight-line extrapolation of the last 10 min
sl=(m-m.shift(10))/10;ex=m+sl*H;t=best(Y[tr],ex[tr]);out["rule_baseline"]=rep(Y[ts],ex[ts],t);print("RULE",{a:round(b,3) for a,b in out["rule_baseline"].items()})
# events on test days: was there an alarm in the 15 min before each crossing?
b=max(out["models"],key=lambda k:out["models"][k]["cv_pr_auc"]);out["chosen"]=b;c=C[b];T=out["models"][b]["threshold"]
al=pd.Series(c.predict_proba(X[ts])[:,1]>=T,index=X[ts].index)
cr=(m>LIM)&(m.shift(1)<=LIM)&ist&(on);cr=cr[cr].index;ev=[];last=None
for q in cr:
    if last is None or (q-last)>pd.Timedelta("30min"):
        w=al[q-pd.Timedelta("20min"):q-pd.Timedelta("1min")]
        if len(w)>5:ev.append((str(q),bool(w.any()),int((q-w[w].index[0]).total_seconds()/60) if w.any() else 0))
    last=q
out["events"]=ev;print("events",len(ev),"caught",sum(e[1] for e in ev),"median lead",np.median([e[2] for e in ev if e[1]]))
# forecasts
reg={}
for tgt in("p","kw"):
    v=d[tgt].rolling(5).mean();y=v.shift(-H)-v;u=on&on.shift(-H,fill_value=False)&X.notna().all(axis=1)&y.notna()&~edge;a=u&~ist;e=u&ist
    q=HistGradientBoostingRegressor(max_iter=150,learning_rate=.06,max_leaf_nodes=15,min_samples_leaf=200,l2_regularization=5,random_state=42).fit(X[a],y[a]);h=q.predict(X[e]);reg[tgt]=q
    out["forecast_"+tgt]=dict(mae=mean_absolute_error(y[e],h),mae_persistence=float(y[e].abs().mean()),r2_change=r2_score(y[e],h),mape=float((np.abs(y[e]-h)/v.shift(-H)[e]).mean()*100));print(tgt,out["forecast_"+tgt])
# response of pressure to a sustained change, estimated on training days, with day bootstrap
from sklearn.linear_model import LinearRegression
def resp(H2,mask):
    r=d.rolling(5).mean();y=(r.p.shift(-H2)-r.p)
    Z=pd.DataFrame({"level":r.p-r.p.rolling(240,min_periods=60).mean(),"trend":r.p-r.p.shift(10),**{"d_"+c:d[c][::-1].rolling(H2).mean()[::-1].shift(-1)-r[c] for c in("f","w","rpm")},**{"l_"+c:r[c]-r[c].rolling(120,min_periods=60).mean() for c in("f","w","rpm","kw")}})
    ok=mask&on&on.shift(-H2,fill_value=False);Q=pd.concat([Z,y.rename("y")],axis=1)[ok].dropna().iloc[::5]
    return Q
out["response"]={}
for H2 in(15,30,60):
    Q=resp(H2,~ist);D=Q.index.normalize();cs=[];U=np.array(sorted(set(D)));idx={u:np.where(D==u)[0] for u in U}
    f=LinearRegression().fit(Q.drop(columns="y"),Q.y)
    for b_ in range(200):
        i=np.concatenate([idx[u] for u in rng.choice(U,len(U))]);cs.append(LinearRegression().fit(Q.drop(columns="y").values[i],Q.y.values[i]).coef_)
    lo,hi=np.percentile(cs,[2.5,97.5],axis=0);N=list(Q.columns[:-1]);out["response"][H2]={c:[float(f.coef_[N.index("d_"+c)]*s),float(lo[N.index("d_"+c)]*s),float(hi[N.index("d_"+c)]*s)] for c,s in(("f",-300),("w",150),("rpm",.3))};print(H2,"R2",round(f.score(Q.drop(columns="y"),Q.y),2),"kPa for feed -300 t/h, water +150 m3/h, speed +0.3 rpm",{k:[round(x,1) for x in v] for k,v in out["response"][H2].items()})
json.dump(out,open("out_warning.json","w"),indent=1,default=str)
joblib.dump(dict(clf=c,name=b,reg=reg,cols=list(X.columns)),"warning.joblib");X[ts].assign(y=Y[ts]).sample(400,random_state=1).to_pickle("parity.pkl")
for q in INC:
    s=X.loc[q];s=s[use.loc[q]];z=pd.Series(c.predict_proba(s)[:,1],index=s.index);z=z[z>=T];print(q,"first alarms",[str(i.time())[:5] for i in z.index[:3]],"n",len(z))
