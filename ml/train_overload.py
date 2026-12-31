# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Overload detection on Minera Escondida SAG-5 (real labels). Group-aware 80/20 split."""
import numpy as np,json,time
from collections import defaultdict
from sklearn.model_selection import StratifiedGroupKFold,train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.ensemble import RandomForestClassifier,ExtraTreesClassifier,HistGradientBoostingClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import *
from common import REF
z=np.load(f"{REF}/matrices.npz");X=z["matriz_a"];y=z["matriz_b"].ravel().astype(int);n=len(X)
R=np.round(X,6);d=defaultdict(list)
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
F=feats(X)
tr,te=next(StratifiedGroupKFold(5,shuffle=True,random_state=42).split(F,y,g))
assert not set(g[tr])&set(g[te])
itr,iva=next(StratifiedGroupKFold(5,shuffle=True,random_state=1).split(F[tr],y[tr],g[tr]));itr,iva=tr[itr],tr[iva]
M={"Logistic Regression":make_pipeline(StandardScaler(),LogisticRegression(max_iter=2000,class_weight="balanced")),
"Random Forest":RandomForestClassifier(300,min_samples_leaf=3,class_weight="balanced_subsample",n_jobs=2,random_state=42),
"Extra Trees":ExtraTreesClassifier(400,min_samples_leaf=2,class_weight="balanced_subsample",n_jobs=2,random_state=42),
"Gradient Boosting":HistGradientBoostingClassifier(max_iter=400,learning_rate=.06,max_leaf_nodes=31,min_samples_leaf=40,l2_regularization=1,random_state=42,early_stopping=False),
"Neural Network (MLP)":make_pipeline(StandardScaler(),MLPClassifier((128,64),alpha=1e-3,early_stopping=True,random_state=42,max_iter=80))}
def th(y,s):
    P,Rr,T=precision_recall_curve(y,s);F1=2*P*Rr/(P+Rr+1e-12);return float(T[np.argmax(F1[:-1])])
def rep(y,s,t):
    h=s>=t;tn,fp,fn,tp=confusion_matrix(y,h).ravel()
    return dict(accuracy=accuracy_score(y,h),balanced=balanced_accuracy_score(y,h),precision=precision_score(y,h,zero_division=0),recall=recall_score(y,h),f1=f1_score(y,h),pr_auc=average_precision_score(y,s),roc_auc=roc_auc_score(y,s),tp=int(tp),fp=int(fp),fn=int(fn),tn=int(tn),threshold=t)
out={"n":n,"overloads":int(y.sum()),"groups":len(set(g)),"train":len(tr),"test":len(te),"models":{}}
for k,m in M.items():
    t0=time.time();m.fit(F[itr],y[itr]);sv=m.predict_proba(F[iva])[:,1];t=th(y[iva],sv);va=average_precision_score(y[iva],sv)
    m.fit(F[tr],y[tr]);r=rep(y[te],m.predict_proba(F[te])[:,1],t);r["val_pr_auc"]=va;out["models"][k]=r
    print(k,{a:round(b,3) for a,b in r.items()},round(time.time()-t0),flush=True)
a,b=train_test_split(np.arange(n),test_size=.2,random_state=42,stratify=y);m=M["Extra Trees"].fit(F[a],y[a]);out["leaky_random_split_extra_trees"]=rep(y[b],m.predict_proba(F[b])[:,1],.5);print("LEAKY",out["leaky_random_split_extra_trees"])
json.dump(out,open("out_overload.json","w"),indent=1)
