# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Steel hit or rock hit, from the sound of one impact and how it rings (400 ms).
Real recordings: SoundImpact (metal, wood and plastic objects, CC BY 4.0) and Tilestone (hammer on 31 limestone slabs).
Extra check only: Piedra Campana (hammer on a natural rock slab in Peru, CC BY 4.0).
Wood and plastic stay in training as "not steel", so the model cannot simply learn which microphone was used.
To retrain on your own sensor, put WAV files named metal_01_01.wav / rock_01_01.wav in data/raw/soundimpact and run this file."""
import numpy as np,json,glob,os,base64,warnings,csv
from math import gcd
from scipy.io import wavfile
from scipy.signal import resample_poly
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold,cross_val_predict
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.ensemble import RandomForestClassifier,ExtraTreesClassifier,HistGradientBoostingClassifier
from sklearn.svm import SVC
from sklearn.metrics import *
from common import REF
warnings.filterwarnings("ignore")
n=19200  # 400 ms at 48 kHz
def rd(f):
    r,a=wavfile.read(f);a=a.astype(float);a=a.mean(1) if a.ndim>1 else a
    if r!=48000:g=gcd(r,48000);a=resample_poly(a,48000//g,r//g)
    return a
def cut(a,n=4800):  # 10 ms before the onset, 90 ms after
    a=a-np.median(a);e=np.convolve(a**2,np.ones(48)/48,"same");i=int(np.argmax(e>.05*e.max()));s=max(0,i-480);c=a[s:s+n];return np.pad(c,(0,n-len(c)))
BB=np.geomspace(200,16000,17)
def feat(a):  # repeated in audio.js
    a=a/(np.abs(a).max()+1e-9);W=1024;H=512;w=np.hanning(W+1)[:-1];fr=np.array([np.abs(np.fft.rfft(a[i:i+W]*w))**2 for i in range(0,n-W+1,H)]);f=np.arange(W//2+1)*48000/W
    E=np.array([fr[:,(f>=l)&(f<h)].sum(1) for l,h in zip(BB[:-1],BB[1:])]).T+1e-9;T=E.sum(1);k0=int(np.argmax(T));P=E[k0:k0+30];
    if len(P)<30:P=np.vstack([P,np.repeat(P[-1:],30-len(P),0)])
    t=P.sum();spec=10*np.log10(P.sum(0)/t+1e-6);ini=10*np.log10(P[:2].sum(0)/P[:2].sum()+1e-6);late=10*np.log10(P[8:20].sum(0)/P[8:20].sum()+1e-6)
    L=10*np.log10(P/P[0]+1e-6);dec=L[[4,8,14,22]].mean(1);bd=L[8:12].mean(0);tt=10*np.log10(P.sum(1)/P.sum(1)[0]+1e-6)
    pk=fr[k0+4:k0+16].sum(0) if k0+16<len(fr) else fr[-12:].sum(0);ton=10*np.log10(pk[4:].max()/pk[4:].mean()+1e-9);fl=10*np.log10(np.exp(np.log(pk[4:]+1e-9).mean())/pk[4:].mean())
    return np.r_[spec,ini,late,bd,dec,tt[[2,4,6,10,16,24]],ton,fl]
X=[];y=[];g=[]
for p in sorted(glob.glob(f"{REF}/soundimpact/*.wav")):
    b=os.path.basename(p)[:-4];X.append(cut(rd(p),n));y.append(int(b.startswith("metal")));g.append(b.rsplit("_",1)[0])
for p in sorted(glob.glob(f"{REF}/tilestone/*.wav")):X.append(cut(rd(p),n));y.append(0);g.append("limestone_"+os.path.basename(p)[:3])
X=np.array([(a/(np.abs(a).max()+1e-9)*32767).round()/32767 for a in X]);y=np.array(y);g=np.array(g)  # 16 bit, as the browser gets it
F=np.round(np.array([feat(a) for a in X]),6)
C={"Logistic Regression":make_pipeline(StandardScaler(),LogisticRegression(C=.02,max_iter=5000,class_weight="balanced")),"SVM (RBF)":make_pipeline(StandardScaler(),SVC(C=1,class_weight="balanced")),"Extra Trees":ExtraTreesClassifier(150,min_samples_leaf=2,max_depth=9,class_weight="balanced",random_state=0),"Random Forest":RandomForestClassifier(150,min_samples_leaf=2,max_depth=9,class_weight="balanced",random_state=0)}
from sklearn.model_selection import StratifiedKFold
out={"dataset":"SoundImpact + Tilestone","limestone":int(sum(k.startswith("limestone") for k in g)),"steel":int(y.sum()),"n":len(y),"objects":len(set(g)),"clip_ms":400,"models":{}};R=8
for k,m in C.items():
    a=[];same=[];kind=np.array([k.split('_')[0] for k in g]);per=[]
    for s in range(R):
        q=cross_val_predict(m,F,y,groups=g,cv=StratifiedGroupKFold(5,shuffle=True,random_state=s));a.append([accuracy_score(y,q),balanced_accuracy_score(y,q),precision_score(y,q),recall_score(y,q),f1_score(y,q)]);per.append([np.mean(q[kind=='metal']==1),np.mean(q[kind=='limestone']==0)])
        if s<3:same.append(accuracy_score(y,cross_val_predict(m,F,y,cv=StratifiedKFold(5,shuffle=True,random_state=s))))
    M=np.mean(a,0);out["models"][k]=dict(zip(("accuracy","balanced","precision","recall","f1"),map(float,M)),accuracy_min=float(np.min(a,0)[0]),accuracy_max=float(np.max(a,0)[0]),same_objects_accuracy=float(np.mean(same)),steel_right=float(np.mean(per,0)[0]),rock_right=float(np.mean(per,0)[1]));print(k,{u:round(v,3) for u,v in out["models"][k].items()},flush=True)
b=max((k for k in C if k in("Extra Trees","Random Forest","Logistic Regression")),key=lambda k:out["models"][k]["balanced"]);out["chosen"]=b;m=C[b]
u=kind=="limestone";from sklearn.base import clone
out["other_recordings"]=float(np.mean(clone(m).fit(F[~u],y[~u]).predict(F[u])==0));print("limestone, when no stone was in training:",out["other_recordings"])
if os.path.exists(f"{REF}/piedra/strikes.csv"):
    W={};Q=[]
    for r in csv.DictReader(open(f"{REF}/piedra/strikes.csv")):
        f=r["file"];W.setdefault(f,rd(f"{REF}/piedra/{f}"));i=int(r["i_peak"]);c=cut(W[f][max(0,i-1500):i+n],n);Q.append(feat((c/(np.abs(c).max()+1e-9)*32767).round()/32767))
    out["ringing_slab"]=dict(n=len(Q),right=float(np.mean(clone(m).fit(F,y).predict(np.round(Q,6))==0)));print("ringing slab",out["ringing_slab"])
tr,te=next(StratifiedKFold(5,shuffle=True,random_state=2).split(F,g))
# (new drops of known objects: the calibrated case, shown in the simulation)
m.fit(F[tr],y[tr]);q=m.predict_proba(F[te])[:,1];h=q>=.5
out["shown"]=dict(train=len(tr),test=len(te),objects=int(len(set(g[te]))),accuracy=accuracy_score(y[te],h),cm=confusion_matrix(y[te],h).tolist());print("chosen",b,out["shown"])
def enc(a):return base64.b64encode((a*32767).round().astype("<i2").tobytes()).decode()
def tree(e):
    t=e.tree_;return [[int(t.feature[i]) if t.children_left[i]>=0 else -1,round(float(t.threshold[i]),9) if t.children_left[i]>=0 else round(float(t.value[i][0][1]/t.value[i][0].sum()),6),int(t.children_left[i]),int(t.children_right[i])] for i in range(t.node_count)]
mdl=dict(kind="trees",trees=[tree(e) for e in m.estimators_]) if hasattr(m,"estimators_") else dict(kind="linear",mean=m[0].mean_.tolist(),scale=m[0].scale_.tolist(),coef=m[1].coef_[0].tolist(),bias=float(m[1].intercept_[0]))
r=np.random.default_rng(3);pk=np.concatenate([r.permutation(np.where((y[te]==v)&(np.isin(kind[te],['metal','limestone'])))[0])[:16] for v in(0,1)]);meta={x["object_id"]:x["source"].split("_",2)[2].split(".")[0] for x in csv.DictReader(open(f"{REF}/soundimpact/metadata.csv"))} if os.path.exists(f"{REF}/soundimpact/metadata.csv") else {}
json.dump(dict(rate=48000,bands=BB.tolist(),model=mdl,clips=[dict(y=int(y[te][i]),src=meta.get(str(g[te][i]),str(g[te][i])),mat=str(g[te][i]).split("_")[0],py=float(q[i]),pcm=enc(X[te][i])) for i in pk]),open("../site/data/sound.json","w"),separators=(",",":"));json.dump(out,open("out_sound.json","w"),indent=1)
M="../site/data/metrics.json";J=json.load(open(M));J["sound"]=out;json.dump(J,open(M,"w"),indent=1);print("MB",os.path.getsize("../site/data/sound.json")/1e6)
