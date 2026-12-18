# Generator for world/audio/golden-hour-grove.ogg (128 s seamless loop). Needs numpy and soundfile.
# Run: python3 golden-hour-grove.py  -> loop_raw.wav, then: ffmpeg -i loop_raw.wav -af volume=-3.3dB -c:a libvorbis -q:a 6 golden-hour-grove.ogg
import numpy as np, soundfile as sf
SR=44100; BPM=60.0; BEAT=60/BPM; BAR=4*BEAT
L=int(32*BAR*SR)          # 128 s loop
rng=np.random.default_rng(1618)
dryL=np.zeros(L); dryR=np.zeros(L)      # dry bus (circular)
sendL=np.zeros(L); sendR=np.zeros(L)    # reverb send
dlyL=np.zeros(L); dlyR=np.zeros(L)      # delay send
def mtof(m): return 440*2**((m-69)/12)
def add(buf,start,sig):
    n=len(sig); idx=(np.arange(n)+start)%L
    np.add.at(buf,idx,sig)
def place(sig,t,pan=0.0,dry=1.0,rev=0.3,dly=0.0):
    s=int(t*SR); gl=np.cos((pan+1)*np.pi/4); gr=np.sin((pan+1)*np.pi/4)
    for b,g in ((dryL,dry*gl),(dryR,dry*gr),(sendL,rev*gl),(sendR,rev*gr),(dlyL,dly*gl),(dlyR,dly*gr)):
        if g: add(b,s,sig*g)
def env(n,a,r,hold_n=None):
    t=np.arange(n)/SR; e=np.ones(n)
    an=int(a*SR); rn=int(r*SR)
    e[:an]=np.sin(np.linspace(0,np.pi/2,an))**2
    e[n-rn:]*=np.cos(np.linspace(0,np.pi/2,rn))**2
    return e
# ---------- pad (additive, warm saw-ish, detuned) ----------
def pad_note(m,dur,a=3.5,r=5.0,bright=1400,det=0.0):
    f=mtof(m)*2**(det/1200); n=int((dur+r)*SR); t=np.arange(n)/SR
    out=np.zeros(n); k=1
    while f*k<5000:
        amp=(1/k)*np.exp(-f*k/bright)
        # slow per-partial shimmer
        out+=amp*np.sin(2*np.pi*f*k*t+rng.uniform(0,6.28))*(1+0.15*np.sin(2*np.pi*rng.uniform(0.05,0.2)*t+rng.uniform(0,6.28)))
        k+=1
    return out*env(n,a,r)
# ---------- choir (formant additive, wordless "oo"/"ah") ----------
FORM={'oo':[(300,1.0,80),(870,0.35,100),(2240,0.12,150)],'ah':[(730,1.0,90),(1090,0.55,110),(2440,0.2,160)]}
def choir_note(m,dur,vowel='oo',a=2.5,r=4.0):
    f=mtof(m); n=int((dur+r)*SR); t=np.arange(n)/SR
    vib=1+0.004*np.sin(2*np.pi*4.8*t+rng.uniform(0,6))*np.clip(t/2,0,1)
    ph=2*np.pi*f*np.cumsum(vib)/SR; out=np.zeros(n); k=1
    while f*k<5000:
        amp=sum(g*np.exp(-0.5*((f*k-c)/bw)**2) for c,g,bw in FORM[vowel])+0.02/k
        out+=amp*np.sin(k*ph+rng.uniform(0,6.28)); k+=1
    # breath
    br=rng.standard_normal(n); B=np.fft.rfft(br); fr=np.fft.rfftfreq(n,1/SR)
    B*=np.exp(-0.5*((fr-1200)/700)**2); br=np.fft.irfft(B,n); br/=np.abs(br).max()+1e-9
    out=out/ (np.abs(out).max()+1e-9) + 0.06*br
    return out*env(n,a,r)
# ---------- bell / kalimba (FM) ----------
def bell(m,ratio=3.5,dec=2.6,idx=2.2):
    f=mtof(m); n=int((dec*2.5)*SR); t=np.arange(n)/SR
    I=idx*np.exp(-t/0.35)
    s=np.sin(2*np.pi*f*t+I*np.sin(2*np.pi*f*ratio*t))*np.exp(-t/dec)
    s+=0.25*np.sin(2*np.pi*2*f*t)*np.exp(-t/(dec*0.4))
    a=int(0.004*SR); s[:a]*=np.linspace(0,1,a)
    return s
# ---------- harmony (original progression, E major colour) ----------
E2=40
chords=[  # (bass, voicing)  each 4 bars = 16 s
 (40,[52,59,63,66,68]),   # Emaj9
 (49,[56,59,63,64,68]),   # C#m9
 (45,[52,56,59,63,66]),   # Amaj9#11 colour (lydian)
 (47,[54,59,61,64,66]),   # Bsus2/add4
 (40,[52,56,59,63,66]),   # Emaj9 (open)
 (44,[51,54,59,63,66]),   # G#m7(add11)
 (45,[52,57,59,61,64]),   # Aadd9
 (47,[52,54,59,61,63]),   # Bsus4 -> loops home to E
]
CH=16.0
for i,(b,v) in enumerate(chords):
    t0=i*CH
    place(0.22*pad_note(b,CH+1.5,bright=500),t0-0.8,pan=0,dry=0.8,rev=0.25)
    for j,m in enumerate(v):
        for det,pan in ((-7,-0.55),(6,0.55)):
            place(0.055*pad_note(m,CH+1.5,bright=1100,det=det),t0-0.8+0.15*j,pan=pan*(0.6+0.1*j),dry=0.55,rev=0.6)
# ---------- drone: E pedal (period divides L) ----------
t=np.arange(L)/SR
lfo=0.75+0.25*np.sin(2*np.pi*t/(L/SR/4))
drone=(np.sin(2*np.pi*mtof(28)*t)*0.55+np.sin(2*np.pi*mtof(40)*t)*0.35+np.sin(2*np.pi*mtof(47)*t)*0.08)*lfo
dryL+=0.16*drone; dryR+=0.16*drone
# ---------- choir line (long tones, original) ----------
choir=[(0,64,'oo'),(1,68,'oo'),(2,68,'ah'),(3,66,'oo'),(4,71,'ah'),(5,70,'oo'),(6,69,'ah'),(7,66,'oo')]
for i,m,v in choir:
    place(0.09*choir_note(m,CH*0.8,v),i*CH+CH*0.15,pan=-0.2,dry=0.35,rev=0.9)
    place(0.05*choir_note(m-12+ (7 if i%2 else 4),CH*0.6,'oo'),i*CH+CH*0.35,pan=0.3,dry=0.3,rev=0.9)
# ---------- generative bells: E-major pentatonic, chord-aware, sparse ----------
PENT=[4,6,8,11,1]  # E F# G# B C#
pool=[m for m in range(64,90) if m%12 in PENT]
last=71
for i,(b,v) in enumerate(chords):
    chordpcs={x%12 for x in v}|{b%12}
    for step in range(32):            # 8th notes over the chord (0.5 s)
        tt=i*CH+step*0.5
        density=0.18 if i in (0,4) else 0.26
        if rng.random()<density:
            cand=[m for m in pool if abs(m-last)<=7] or pool
            w=np.array([2.5 if m%12 in chordpcs else 1.0 for m in cand]); w/=w.sum()
            m=rng.choice(cand,p=w); last=m
            vel=rng.uniform(0.5,1.0)
            place(0.07*vel*bell(m,ratio=rng.choice([3.5,2.0,4.0])),tt+rng.normal(0,0.012),pan=rng.uniform(-0.7,0.7),dry=0.6,rev=0.55,dly=0.35)
# ---------- low felt "heartbeat" swell, very soft, no drums ----------
for bar in range(0,32,2):
    n=int(2.0*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*(mtof(40)*(1+0.3*np.exp(-tt/0.05)))*tt)*np.exp(-tt/0.6)*(1-np.exp(-tt/0.01))
    place(0.05*s,bar*BAR,dry=0.7,rev=0.2)
# ---------- forest: wind + leaves (circular-filtered noise, periodic) ----------
def cnoise(lo,hi,g):
    N=np.fft.rfft(rng.standard_normal(L)); fr=np.fft.rfftfreq(L,1/SR)
    N*=np.exp(-0.5*((np.log(fr+1)-np.log((lo*hi)**0.5))/(0.5*np.log(hi/lo)))**2)
    x=np.fft.irfft(N,L); return g*x/np.abs(x).max()
T=L/SR
wmod=0.55+0.25*np.sin(2*np.pi*t/(T/2)+1)+0.2*np.sin(2*np.pi*t/(T/8)+2)
dryL+=cnoise(250,1400,0.05)*wmod; dryR+=cnoise(250,1400,0.05)*np.roll(wmod,SR*3)
lmod=np.clip(np.sin(2*np.pi*t/(T/4))+0.2,0,None)**2
dryL+=cnoise(3000,8000,0.012)*lmod; dryR+=cnoise(3000,8000,0.012)*np.roll(lmod,SR*5)
# ---------- birds (synth chirps, golden-hour sparse) ----------
def chirp(base,nsyl):
    out=[]
    for k in range(nsyl):
        d=rng.uniform(0.06,0.16); n=int(d*SR); tt=np.arange(n)/SR
        f=base*(1+rng.uniform(-0.25,0.35)*tt/d)+300*np.sin(2*np.pi*rng.uniform(30,60)*tt)
        s=np.sin(2*np.pi*np.cumsum(f)/SR)*np.sin(np.pi*tt/d)**2
        out+= [s,np.zeros(int(rng.uniform(0.04,0.12)*SR))]
    return np.concatenate(out)
for k in range(14):
    place(0.018*chirp(rng.uniform(2600,4200),rng.integers(2,6)),rng.uniform(0,T),pan=rng.uniform(-0.9,0.9),dry=0.5,rev=0.7)
# ---------- fireflies: tiny high sparkles ----------
for k in range(60):
    m=rng.choice([88,90,92,95,97,100]); n=int(1.2*SR); tt=np.arange(n)/SR
    s=np.sin(2*np.pi*mtof(m)*tt)*np.exp(-tt/0.25)*(1-np.exp(-tt/0.003))
    place(0.012*s,rng.uniform(0,T),pan=rng.uniform(-1,1),dry=0.2,rev=0.9)
# ---------- circular effects ----------
def cconv(x,ir):
    h=np.zeros(L); h[:len(ir)]=ir
    return np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(h),L)
def make_ir(sec,seed):
    r=np.random.default_rng(seed); n=int(sec*SR); tt=np.arange(n)/SR
    lo=r.standard_normal(n)*np.exp(-tt/(sec/5.0)); hi=r.standard_normal(n)*np.exp(-tt/(sec/14))
    # crude damping: low band lasts longer
    Lo=np.fft.rfft(lo); fr=np.fft.rfftfreq(n,1/SR); Lo*=1/(1+(fr/2500)**2); lo=np.fft.irfft(Lo,n)
    ir=lo+0.5*hi; pre=int(0.025*SR); ir=np.concatenate([np.zeros(pre),ir])
    return ir/np.sqrt(np.sum(ir**2))
irL=make_ir(6.0,7); irR=make_ir(6.0,8)
# ping-pong dotted-eighth delay (0.75 s), feedback 0.45, darkening
dl=int(0.75*SR); dirL=np.zeros(dl*8); dirR=np.zeros(dl*8)
for k in range(1,8):
    (dirL if k%2 else dirR)[k*dl-1]=0.45**(k-1)
dlyOutL=cconv(dlyL,dirL)+cconv(dlyR,dirR); dlyOutR=cconv(dlyR,dirL)+cconv(dlyL,dirR)
def lp(x,fc):
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X/(1+(fr/fc)**4),len(x))
dlyOutL=lp(dlyOutL,3500); dlyOutR=lp(dlyOutR,3500)
sendL+=0.4*dlyOutL; sendR+=0.4*dlyOutR
wetL=cconv(sendL,irL); wetR=cconv(sendR,irR)
outL=dryL+0.5*dlyOutL+0.55*wetL; outR=dryR+0.5*dlyOutR+0.55*wetR
# master: gentle high-cut and low-cut (circular), soft clip
def hp(x,fc):
    X=np.fft.rfft(x); fr=np.fft.rfftfreq(len(x),1/SR); return np.fft.irfft(X*(fr**4/(fr**4+fc**4)),len(x))
outL=lp(hp(outL,30),9000); outR=lp(hp(outR,30),9000)
mx=max(np.abs(outL).max(),np.abs(outR).max()); outL/=mx; outR/=mx
st=np.stack([outL,outR],1)*0.89
sf.write('loop_raw.wav',st,SR,subtype='FLOAT')
print('done',L/SR)
