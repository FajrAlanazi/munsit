# © 2026 Fajr Atif Alanazi (فجر عاطف العنزي). All rights reserved. جميع الحقوق محفوظة.
# Munsit (مُنصت). Copying, reuse or redistribution needs written permission. See LICENSE.
"""Tileable material maps (colour, normal, roughness) made with spectral noise. No photos used."""
import numpy as np
from PIL import Image
N=1024;fy=np.fft.fftfreq(N)[:,None]*N;fx=np.fft.rfftfreq(N)[None]*N
def fbm(seed,beta=1.8,ax=1,ay=1,lo=1,hi=512):
    r=np.random.default_rng(seed);f=np.hypot(fx*ax,fy*ay);f[0,0]=1;s=f**(-beta/1)*((f>=lo)&(f<=hi));s[0,0]=0
    z=np.fft.irfft2(s*np.exp(2j*np.pi*r.random(s.shape)),(N,N));return (z-z.mean())/z.std()
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def normal(h,k):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k;n=np.dstack([-dx,dy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True);return n*.5+.5
def save(n,c,h,k,r):
    Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).save(f'../site/tex/{n}_c.webp',quality=86);Image.fromarray((normal(h,k)*255).astype('uint8')).save(f'../site/tex/{n}_n.webp',quality=88)
    Image.fromarray((np.clip(r,0,1)*255).astype('uint8')).save(f'../site/tex/{n}_r.webp',quality=82)
def mix(a,b,m):return a*(1-m[...,None])+np.asarray(b)*m[...,None]
def painted(n,col,seed,wear=1.7,streak=1.0):
    lf=fbm(seed,1.6,hi=12);mf=fbm(seed+1,1.5,lo=4,hi=200);fine=fbm(seed+2,.6,lo=60);st=fbm(seed+3,1.1,ax=1,ay=.06,lo=3,hi=260)
    c=np.ones((N,N,3))*np.array(col);c*=(1+.045*lf+.018*fine)[...,None]
    dust=sm(lf*.6+mf*.7,-.2,1.8)*.38;c=mix(c,(.56,.52,.45),dust)
    run=sm(st+.5*lf,1.0,2.6)*.55*streak;c=mix(c,(.36,.2,.11),run)
    ch=mf+.45*fine+.35*st;chip=sm(ch,wear,wear+.12);halo=sm(ch,wear-.5,wear);c=mix(c,(.42,.24,.13),halo*.5)
    rust=np.dstack([.31+.07*fine,.17+.045*fine,.1+.03*fine]);c=c*(1-chip[...,None])+rust*chip[...,None]
    sc=np.zeros((N,N));r=np.random.default_rng(seed+9)
    for _ in range(60):
        x,y,a,L=r.random()*N,r.random()*N,r.random()*6.3,int(30+r.random()*120);t=np.arange(L);sc[(y+np.sin(a)*t).astype(int)%N,(x+np.cos(a)*t).astype(int)%N]=r.random()
    c=mix(c,(.72,.74,.76),sc*.4);save(n,c,.012*fine+.03*mf*.3-.5*chip-.1*sc,1.6,.5+.05*lf+.3*dust+.42*chip+.2*run)
painted('shell',(.40,.47,.53),11,1.85);painted('frame',(.36,.40,.45),51,2.35,.5);painted('yellow',(.78,.56,.10),91,1.6,.6);painted('motor',(.15,.29,.42),131,2.4,.4);painted('pipe',(.12,.42,.5),171,1.9,.6)
# raw worn steel / liner
lf=fbm(201,1.6,hi=14);mf=fbm(202,1.4,lo=4,hi=200);fi=fbm(203,.5,lo=60);br=fbm(204,.9,ax=1,ay=.03,lo=6);c=np.ones((N,N,3))*np.array((.40,.39,.38));c*=(1+.07*lf+.05*br+.04*fi)[...,None];ru=sm(lf*.7+mf*.8,.5,2.0)*.65;c=mix(c,(.33,.19,.11),ru);save('steel',c,.05*mf+.03*fi+.03*br,1.4,.36+.06*br+.45*ru)
# concrete: fines, pits, stains, hairline cracks
lf=fbm(301,1.7,hi=10);mf=fbm(302,1.3,lo=6,hi=240);fi=fbm(303,.35,lo=100);pit=sm(fbm(304,.7,lo=50,hi=300),2.3,2.9);cr=np.abs(fbm(305,1.7,lo=2,hi=140));crack=(1-sm(cr,0,.012))*sm(lf,.3,1.2);c=np.ones((N,N,3))*np.array((.47,.465,.45));c*=(1+.07*lf+.05*mf+.045*fi)[...,None];oil=sm(fbm(306,2.0,hi=9),1.2,2.2)*.45;c=mix(c,(.17,.155,.14),oil);c=mix(c,(.2,.2,.2),np.clip(pit*.6+crack*.75,0,1));save('concrete',c,.05*mf+.03*fi-.6*pit-.5*crack,1.5,.86+.05*mf-.42*oil)
# ore
lf=fbm(401,1.5,hi=20);mf=fbm(402,1.1,lo=5);fi=fbm(403,.3,lo=80);c=np.ones((N,N,3))*np.array((.42,.39,.35));c*=(1+.12*lf+.10*mf+.06*fi)[...,None];gl=sm(fbm(404,.6,lo=40),2.2,2.7);c=mix(c,(.62,.42,.2),gl*.8);save('ore',c,.16*mf+.05*fi,1.8,.93-.5*gl)
