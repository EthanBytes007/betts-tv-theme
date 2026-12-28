# The startup sound with a holiday's own voice in it. The switch, the ring going round and the deep hit stay,
# so it is always recognizably Betts.TV. Times follow the animation: hit 1.79 s, dot 2.47 s, end 4.7 s.
import numpy as np, subprocess, sys
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR=48000; N=int(SR*5.4); P=2*np.pi
T=lambda d:np.arange(int(d*SR))/SR
def bp(x,a,b,o=2): return sosfilt(butter(o,[a,b],'band',fs=SR,output='sos'),x)
def lp(x,a,o=2): return sosfilt(butter(o,a,'low',fs=SR,output='sos'),x)
def hp(x,a,o=2): return sosfilt(butter(o,a,'high',fs=SR,output='sos'),x)
class S:
    def __init__(s,seed=3): s.r=np.random.default_rng(seed); s.mix=np.zeros((N,2)); s.wet=np.zeros((N,2))
    def add(s,x,t,g=1,pan=0,send=.3):
        x=np.asarray(x)
        if x.ndim==1: x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
        i=int(t*SR); n=min(len(x),N-i)
        if n>0: s.mix[i:i+n]+=x[:n]*g; s.wet[i:i+n]+=x[:n]*g*send
    def noise(s,d): return s.r.standard_normal(int(d*SR))
    def mallet(s,f,d=1.8): t=T(d); return (np.sin(P*f*t)*np.exp(-t*3.2)+.35*np.sin(P*f*3.93*t)*np.exp(-t*11)+.12*np.sin(P*f*9.2*t)*np.exp(-t*28))*np.minimum(1,t/.003)
    def bell(s,f,d=2.6,k0=2): t=T(d); return sum(a*np.sin(P*f*m*t)*np.exp(-t*k*k0/2) for m,a,k in((1,1,2),(2,.45,3),(3.01,.25,5),(4.2,.12,8)))*np.minimum(1,t/.002)
    def pluck(s,f,d=1.8,bright=.5): # a string: harp, fiddle or guitar
        p=int(SR/f); b=lp(s.noise((p+400)/SR),2000+6000*bright)[-p:]; out=np.zeros(int(d*SR)); y=b.copy(); k=.5
        for i in range(0,len(out),p):
            n=min(p,len(out)-i); out[i:i+n]=y[:n]; y=.996*((1-k)*y+k*np.roll(y,1))
        return out/np.abs(out).max()*np.minimum(1,(len(out)-np.arange(len(out)))/2000)
    def pad(s,f,d,at,rel,vib=0):
        t=T(d); e=np.minimum(1,t/at)*np.minimum(1,(d-t)/rel); L=R=0; v=vib*np.sin(P*5.2*t)/5.2
        for k in(-1,0,1):
            for h in range(1,9):
                a=1/h**1.55; ph=s.r.uniform(0,P,2); w=P*f*h*((1+k*.0028)*t+v); L=L+a*np.sin(w+ph[0]); R=R+a*np.sin(w+ph[1])
        return np.stack([L,R],1)*e[:,None]/6
    def base(s,chord=((36.7,.3),(73.4,.75),(110,.5),(146.8,.5),(185,.34),(220,.26),(293.7,.12)),notes=True,padg=.62):
        c=T(.09); click=bp(s.noise(.09),350,1900)*np.exp(-c*80)+1.1*np.sin(P*95*c)*np.exp(-c*60)
        s.add(click,.18,.55,-.1,.35); s.add(click[:2400],.29,.28,.1,.3)
        h=T(1.7); s.add(lp(np.sin(P*73.4*h)+.4*np.sin(P*146.8*h),400)*np.minimum(1,h/.5)*np.minimum(1,(1.7-h)/.3),.28,.16,0,.1)
        if notes: s.add(s.mallet(146.8,2),.30,.55,-.15,.45); s.add(s.mallet(220,2),.98,.5,.12,.45)
        d=.86; t=T(d); n=s.noise(d)[:len(t)]; u=t/d
        o=(bp(n,110,380)*(1-u)+bp(n,350,1000)*np.sin(np.pi*u)+.8*bp(n,900,2600)*u**2)*np.sin(np.pi*np.clip(u,0,1)**1.7)**2
        pan=np.interp(u,[0,.35,.7,1],[.1,-.8,.1,.75]); s.add(np.stack([o*np.cos((pan+1)*np.pi/4),o*np.sin((pan+1)*np.pi/4)],1),1.10,.75,0,.35)
        b=T(1.5); f=38+48*np.exp(-b*18); s.add(np.tanh(1.6*np.sin(P*np.cumsum(f)/SR))*np.exp(-b*2.5)*np.minimum(1,b/.002),1.79,.72,0,.12)
        s.add(lp(s.noise(.125),600)*np.exp(-np.arange(6000)/900),1.79,.35,0,.5)
        for f,g in chord: s.add(s.pad(f,2.7,.05,1.9),1.79,g*padg,0,.35)
        if notes: s.add(s.mallet(293.7,2),1.80,.3,-.1,.5)
    def boom(s,t,g=1,pan=0): # a firework some way off, then its crackle
        b=T(1.3); s.add(lp(s.noise(1.3),190)*np.exp(-b*4.5)*np.minimum(1,b/.004)*5+np.sin(P*np.cumsum(34+50*np.exp(-b*14))/SR)*np.exp(-b*4),t,.42*g,pan,.8)
        for _ in range(34): x=s.noise(.018); s.add(bp(x,1500,5200)*np.exp(-np.arange(len(x))/200),t+.18+s.r.exponential(.28),.11*g*s.r.uniform(.3,1),pan+s.r.uniform(-.5,.5),.6)
    def out(s,name,top=6000):
        i=T(1.9); ir=np.stack([s.r.standard_normal(len(i)) for _ in(0,1)],1)*np.exp(-i*3.3)[:,None]; ir=np.stack([lp(ir[:,k],2600) for k in(0,1)],1); ir/=np.sqrt((ir**2).sum(0))
        x=s.mix+.75*np.stack([fftconvolve(s.wet[:,k],ir[:,k])[:N] for k in(0,1)],1)
        x=sosfilt(butter(2,26,'high',fs=SR,output='sos'),x,axis=0); x=np.stack([lp(x[:,k],top) for k in(0,1)],1)
        x=np.tanh(x/np.abs(x).max()*1.35); x=x[:int(4.7*SR)]; x*=np.minimum(1,(len(x)-np.arange(len(x)))/(SR*.9))[:,None]
        wavfile.write('/tmp/s.wav',SR,(x*30000).astype(np.int16))
        # as loud as the everyday one is now
        import re; I=float(re.findall(r'I:\s+(-?[\d.]+) LUFS',subprocess.run(['ffmpeg','-hide_banner','-i','/tmp/s.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr)[-1])
        subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/s.wav','-af',f'volume={-26.7-I}dB','-ar','24000','-c:a','pcm_s16le',f'{name}.wav'],check=True)
        print(name,round(-26.7-I,1),'dB')
D,E4,Fs,G,A3,B3,Cs,D4,Fs4,A4,D5,E5,Fs5,A5=146.8,329.6,185,196,220,246.9,277.2,293.7,370,440,587.3,659.3,740,880

def christmas(): # sleigh bells coming closer, and three church-like chimes on the name
    s=S(); s.base(notes=False)
    j=lambda: hp(sum(np.sin(P*f*T(.16)+s.r.uniform(0,6)) for f in(3120,3890,4470,5230,5710))/5*np.exp(-T(.16)*26)+.12*s.noise(.16)*np.exp(-T(.16)*60),2200)
    for k in range(22): s.add(j(),.30+k*.17+(0.02 if k%2 else 0),(.13+.022*min(k,9))*(1 if k%2==0 else .6)*(1 if k<14 else max(0,1-(k-14)/8)),-.5+k*.05,.5)
    for f,t,g in((D4,.30,.3),(A4,.98,.3),(D5,1.80,.42),(Fs5,2.12,.3),(A5,2.47,.36)): s.add(s.bell(f,3,1.3),t,g,.2*np.sin(t*4),.7)
    s.out('christmas',8500)
def newyear(): # a clock ticks down, a cork-like pop, fireworks and glitter
    s=S(); s.base(notes=False)
    for k,t in enumerate((.30,.67,1.04,1.41)): x=T(.05); s.add(bp(s.noise(.05),1400,3600)*np.exp(-x*150)+.7*np.sin(P*(1250 if k%2 else 980)*x)*np.exp(-x*110),t,.34+.05*k,.25*(-1)**k,.4)
    w=T(.55); s.add(np.sin(P*np.cumsum(500+900*(w/.55)**2)/SR)*np.sin(np.pi*w/.55)*.6,1.22,.05,.2,.6)
    s.boom(1.80,1,-.3); s.boom(2.47,.8,.5); s.boom(3.0,.45,-.6)
    for k,f in enumerate((D5,Fs5,A5,D5*2,A5,Fs5*2)): s.add(s.bell(f,1.6,2.4),1.85+k*.11,.11,-.6+k*.24,.8)
    s.out('newyear',8000)
def valentines(): # a heartbeat, then a harp runs up into a warm chord
    s=S(); s.base(((36.7,.25),(73.4,.7),(110,.5),(146.8,.5),(185,.4),(220,.35),(277.2,.24),(329.6,.14)),notes=False,padg=.7)
    b=T(.3); lub=np.sin(P*np.cumsum(46+26*np.exp(-b*30))/SR)*np.exp(-b*13)*np.minimum(1,b/.006)
    for t in(.30,1.02): s.add(lub,t,.95,0,.12); s.add(lub,t+.2,.62,0,.12)
    for k,f in enumerate((D,A3,D4,Fs4,A4,Cs*2,E5,Fs5)): s.add(s.pluck(f,2.6,.35),1.42+k*.075,.26,-.5+k*.13,.6)
    s.add(s.pluck(A5,2.2,.3),2.47,.2,.3,.7); s.out('valentines',7000)
def stpatricks(): # a frame drum and a quick harp turn
    s=S(); s.base(((36.7,.3),(73.4,.8),(110,.6),(146.8,.55),(220,.4),(293.7,.16)),notes=False)
    def drum(g,t,f=92): b=T(.35); s.add((np.sin(P*np.cumsum(f*(1+.5*np.exp(-b*45)))/SR)*np.exp(-b*13)+.25*lp(s.noise(.35),900)*np.exp(-b*40)),t,g,-.1,.3)
    for k,(t,g) in enumerate(((.30,.7),(.55,.3),(.68,.36),(.80,.62),(1.05,.3),(1.18,.36),(1.30,.62),(1.55,.42),(1.67,.5))): drum(g,t,98 if g>.5 else 122)
    for f,t in((D4,.30),(E4,.46),(Fs4,.55),(A4,.80),(B3*2,1.05),(A4,1.30),(Fs4,1.55),(A4,1.67),(D5,1.80),(Fs5,2.14),(E5,2.30),(D5,2.47)): s.add(s.pluck(f,1.9,.75),t,.27,.25*np.sin(t*5),.45)
    s.out('stpatricks',8000)
def easter(): # birds at first light, and a music box
    s=S(); s.base(((36.7,.2),(73.4,.6),(110,.5),(146.8,.5),(185,.42),(220,.36),(329.6,.16)),notes=False)
    def bird(t,f,n,pan):
        for k in range(n): x=T(.085); s.add(np.sin(P*np.cumsum(f*(1+.18*np.sin(np.pi*x/.085)+.03*k))/SR)*np.sin(np.pi*x/.085)**2,t+k*.115,.075,pan,.8)
    bird(.35,3300,3,-.6); bird(.92,2700,2,.6); bird(2.75,3400,4,.55); bird(3.35,2900,2,-.5)
    for f,t in((A4,.30),(D5,.55),(Fs5,.80),(E5,1.05),(D5,1.30),(Fs5,1.55),(A5,1.80),(Fs5,2.12),(D5*2,2.47)): s.add(s.bell(f,1.9,2.2)+.15*s.mallet(f*2,1.9),t,.17,.3*np.sin(t*6),.6)
    s.out('easter',8000)
def july4(): # a snare roll into fireworks over a brass-like chord
    s=S(); s.base(((36.7,.3),(73.4,.8),(110,.7),(146.8,.7),(185,.5),(220,.45),(293.7,.3),(370,.12)),notes=False,padg=.75)
    t=.30
    while t<1.76: u=(t-.3)/1.46; x=s.noise(.09); e=np.exp(-T(.09)*48); s.add((bp(x,900,5200)*.8+.5*np.sin(P*188*T(.09)))*e,t,(.12+.5*u**1.6)*(1.25 if int((t-.3)/.0615)%4==0 else .85),.1,.3); t+=.0615
    for f,t in((D,.30),(A3,.98)): s.add(s.pad(f,.62,.03,.3),t,.55,0,.4)
    s.boom(1.80,1.15,-.45); s.boom(2.47,1,.5); s.boom(2.95,.6,0); s.out('july4',7500)
def halloween(): # low wind, a wobbling voice, and an organ chord that never settles
    s=S(); s.base(((36.7,.35),(73.4,.75),(87.3,.5),(103.8,.5),(146.8,.45),(174.6,.35),(207.7,.3)),notes=False,padg=.62)
    w=T(4.6); n=s.noise(4.6); s.add(sum(bp(n,c,c*1.35)*(.5+.5*np.sin(P*r*w+q)) for c,r,q in((260,.33,0),(430,.21,2),(690,.27,4)))*np.sin(np.pi*w/4.6),.05,.5,-.2,.5)
    d=1.55; t=T(d); f=np.interp(t,[0,.35,.75,1.15,d],[A4,A4,A4*1.06,A4*1.5,D5]); s.add(np.sin(P*np.cumsum(f*(1+.014*np.sin(P*5.6*t)))/SR)*np.minimum(1,t/.18)*np.minimum(1,(d-t)/.12),.28,.13,.2,.8)
    for f,t in((D4,1.80),(D4*2**(1/12),2.14),(D5*2**(6/12)/1,2.47)): s.add(s.bell(f,2.6,1.4),t,.24,-.3,.8)
    x=T(1.1); cr=np.zeros(len(x)); q=0
    while q<1.0: k=int(q*SR); m=s.noise(.006); cr[k:k+len(m)]+=m*np.exp(-np.arange(len(m))/60); q+=.012+.03*abs(np.sin(q*5))
    s.add(bp(cr,500,1700),.35,.35,.6,.4); s.out('halloween',6500)
def thanksgiving(): # a fire crackles, and an acoustic guitar
    s=S(); s.base(((36.7,.25),(73.4,.7),(110,.55),(146.8,.5),(185,.42),(220,.36),(293.7,.16)),notes=False,padg=.6)
    for _ in range(46): x=s.noise(.012); s.add(bp(x,900,4200)*np.exp(-np.arange(len(x))/130),s.r.uniform(.15,4.0),.17*s.r.uniform(.2,1)**2,s.r.uniform(-.6,.6),.25)
    for f,t,g in((D,.30,.4),(A3,.52,.3),(D4,.74,.3),(G,.98,.36),(B3,1.20,.3),(D4,1.42,.3)): s.add(s.pluck(f,2.3,.5),t,g,-.15,.3)
    for k,f in enumerate((73.4,110,D,A3,D4,Fs4)): s.add(s.pluck(f,2.9,.5),1.80+k*.024,.36,-.25+k*.1,.35)
    s.add(s.pluck(A4,2.2,.45),2.47,.3,.15,.45); s.out('thanksgiving',6500)
if __name__=='__main__':
    # Needs numpy, scipy and ffmpeg. Works in a folder of its own, then puts each sound where it belongs.
    import os, pathlib, tempfile, wave
    seasons=pathlib.Path(__file__).resolve().parents[2]/'seasons'
    os.chdir(tempfile.mkdtemp())
    for f in(christmas,newyear,valentines,stpatricks,easter,july4,halloween,thanksgiving):
        f(); r=wave.open(f.__name__+'.wav')
        with wave.open(str(seasons/f.__name__/'tv/intro.wav'),'wb') as w: w.setparams(r.getparams()); w.writeframes(r.readframes(r.getnframes()))
