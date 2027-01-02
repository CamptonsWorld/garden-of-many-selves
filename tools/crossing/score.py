#!/usr/bin/env python3
"""The score of the Crossing (world/crossing.html). Original, 80 beats a minute, in D.

Six layers of one eight-bar round (24 s) that the page fades in as the flight goes on, so the music grows with the person
and never has to wait for a cut; a beginning for the lift-off and an ending for the arrival.

  apt install fluidsynth musescore-general-soundfont ffmpeg; pip install mido numpy
  python3 tools/crossing/score.py            (from the repository root; writes world/places/crossing/sound/*.mp3)

Played by MuseScore General (MIT; its parts are CC0 or public domain)."""
import os, random, subprocess, sys, tempfile, wave
import mido, numpy as np
OUT = 'world/places/crossing/sound'; SF = '/usr/share/sounds/sf3/MuseScore_General.sf3'; TPB = 480; BPM = 80; SR = 44100
INST = dict(vln=48, vla=49, bass=43, horn=60, harp=46, choir=52, flute=73, trpt=61, timp=47, cello=42, glock=9, pizz=45, celesta=8, solo=40, crash=-1)
STEP = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def p(s):
    if not isinstance(s, str): return s
    o = int(s[-1]); a = s[:-1]; return 12 * (o + 1) + STEP[a[0]] + (1 if '#' in a else -1 if 'b' in a else 0)
# the round: D, A over C#, B minor, G, E minor 7, D over F#, G, A suspended into A
ROUND = [('D2', 'D3 A3 D4 F#4'), ('C#2', 'E3 A3 C#4 E4'), ('B1', 'F#3 B3 D4 F#4'), ('G1', 'G3 B3 D4 G4'), ('E2', 'G3 B3 D4 E4'), ('F#2', 'A3 D4 F#4 A4'), ('G1', 'G3 B3 D4 G4'), ('A1', 'E3 A3 D4 E4')]
ROUND = [(a, b.split()) for a, b in ROUND]

class Part:
    def __init__(s, seed=3): s.ev = []; s.ch = {}; s.r = random.Random(seed)
    def c(s, i):
        if i == 'crash': return 9
        if i not in s.ch: n = len(s.ch); s.ch[i] = n if n < 9 else n + 1
        return s.ch[i]
    def note(s, i, t, d, n, v):
        j = s.r.uniform(-.012, .012); c = s.c(i)
        s.ev += [(max(0, t + j), 1, c, p(n), int(min(127, max(1, v + s.r.uniform(-3, 3))))), (t + d, 0, c, p(n), 0)]
    def swell(s, i, t0, t1, a, b):
        n = max(2, int((t1 - t0) * 6)); c = s.c(i)
        for k in range(n + 1): s.ev.append((t0 + (t1 - t0) * k / n, 2, c, 11, int(a + (b - a) * k / n)))
    def line(s, i, t, seq, v, tr=0):
        for x in seq.split():
            n, d = x.split(':'); d = float(d)
            if n != '-': s.note(i, t, d * .99, p(n) + tr, v)
            t += d
    def render(s, seconds, gain=.5):
        m = mido.MidiFile(ticks_per_beat=TPB); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(BPM)))
        pan = dict(vln=44, vla=74, cello=82, bass=88, harp=36, flute=56, glock=90, celesta=86, horn=50, pizz=40, choir=64, solo=60)
        for i, c in s.ch.items():
            tr += [mido.Message('program_change', channel=c, program=INST[i]), mido.Message('control_change', channel=c, control=10, value=pan.get(i, 64)), mido.Message('control_change', channel=c, control=91, value=96), mido.Message('control_change', channel=c, control=11, value=110)]
        was = 0
        for t, kind, c, a, b in sorted(s.ev, key=lambda e: (e[0], e[1] == 1)):
            k = round(t * TPB); dt = k - was; was = k
            tr.append(mido.Message(('note_off', 'note_on', 'control_change')[kind], channel=c, time=dt, **({'control': a, 'value': b} if kind == 2 else {'note': a, 'velocity': b})))
        d = tempfile.mkdtemp(); m.save(d + '/a.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', str(gain), '-r', str(SR), '-o', 'synth.reverb.room-size=0.85', '-o', 'synth.reverb.level=0.7', '-o', 'synth.reverb.width=40', '-F', d + '/a.wav', SF, d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        w = wave.open(d + '/a.wav'); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).astype(float) / 32768; n = int(seconds * SR)
        return np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]

def save(name, x, level, kbps, fade=0):
    loud = np.abs(x).reshape(len(x), 2).max(1); hop = SR // 10; e = np.sqrt((x[:len(x) // hop * hop].mean(1).reshape(-1, hop) ** 2).mean(1)); x = x * 10 ** (level / 20) / np.sqrt((np.sort(e)[len(e) // 2:] ** 2).mean())
    x = np.tanh(x * 1.05) / 1.05
    if fade: k = int(fade * SR); x[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
    f = tempfile.mktemp('.wav'); w = wave.open(f, 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3'], check=True); print(name, round(len(x) / SR, 1), 's', os.path.getsize(f'{OUT}/{name}.mp3') // 1024, 'KB, peak', round(loud.max(), 2))

def layer(name, write, level, kbps=72):
    """Twice round and a little over: the page loops from 24 s to 48 s, where the end of the round before is still ringing."""
    q = Part(len(name) * 7)
    for k in range(3): write(q, k * 32)
    save(name, q.render(49.2), level, kbps)

def air(q, o):       # low strings and far voices, always there
    for b, (lo, up) in enumerate(ROUND):
        t = o + b * 4; q.note('cello', t, 4.1, p(lo) + 12, 50); q.note('bass', t, 4.1, lo, 44)
        for n in up[:3]: q.note('vla', t, 4.1, n, 44)
        for n in up[1:3]: q.note('choir', t, 4.1, p(n), 40)
def bells(q, o):     # single lights
    for t, n, v in [(0, 'A5', 62), (1.5, 'D6', 54), (5, 'E5', 52), (6.5, 'C#6', 56), (9, 'B5', 60), (10.5, 'F#6', 50), (14, 'D6', 58), (16.5, 'G5', 54), (18, 'B5', 58), (21, 'A5', 60), (22.5, 'F#6', 52), (25, 'D6', 58), (26.5, 'B5', 50), (29, 'E6', 58), (30.5, 'A5', 50)]: q.note('celesta', o + t, 3, n, v); q.note('glock', o + t, 2, n, v - 24)
def thread(q, o):    # the tune, alone: one line, as the line is drawn
    q.line('cello', o, 'D4:1.5 E4:.5 F#4:1 A4:1 A4:1.5 G4:.5 E4:2 F#4:1.5 E4:.5 D4:1 B3:1 D4:3 -:1 G4:1.5 A4:.5 B4:1 G4:1 A4:2 F#4:2 G4:1.5 F#4:.5 E4:1 D4:1 E4:3 -:1', 74)
def weave(q, o):     # harp: threads going across
    for b, (lo, up) in enumerate(ROUND):
        pat = [p(lo) + 12] + [p(x) for x in up] + [p(x) + 12 for x in up[1:]]
        for k, s in enumerate([0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 4, 5, 6, 7]): q.note('harp', o + b * 4 + k * .25, 1, pat[s], 52 + (9 if k % 4 == 0 else 0))
def turning(q, o):   # the clockwork: plucked strings and soft drum
    for b, (lo, up) in enumerate(ROUND):
        t = o + b * 4
        for k, s in enumerate([0, 2, 1, 3, 2, 1, 3, 2]): q.note('pizz', t + k * .5, .4, up[s % 4], 62 if k % 2 == 0 else 50)
        q.note('timp', t, .8, p(lo) + (12 if p(lo) < 38 else 0), 44); q.note('timp', t + 2.5, .6, p(lo) + (12 if p(lo) < 38 else 0), 32); q.note('pizz', t, .6, p(lo) + 12, 66)
def wide(q, o):      # everyone: high strings, horns and voices
    top = 'F#5:2 A5:2 E5:3 C#5:1 D5:2 F#5:2 G5:3 B5:1 B5:2 G5:2 A5:3 F#5:1 G5:2 B5:2 A5:2 C#6:2'; q.line('vln', o, top, 72); q.line('vln', o, top, 58, -12)
    for b, (lo, up) in enumerate(ROUND):
        for n in up[1:]: q.note('horn', o + b * 4, 4.05, n, 56); q.note('choir', o + b * 4, 4.05, p(n) + 12, 66)

def lift():
    """Lift-off and the first look back: a held breath, a climb, and the tune as the island opens (24 s and its echo)."""
    q = Part(5)
    for b, (lo, up) in enumerate(ROUND):
        t = b * 4; z = [0, 1, 1, 2, 2, 3, 2, 1][b]
        q.note('cello', t, 4.1, p(lo) + 12, 50 + 14 * z); q.note('bass', t, 4.1, lo, 44 + 16 * z)
        for n in up: q.note('vla', t, 4.1, n, 46 + 13 * z)
        if z >= 2:
            for n in up[1:]: q.note('horn', t, 4.05, n, 60 + 8 * z); q.note('choir', t, 4.05, p(n) + 12, 56 + 10 * z)
        pat = [p(lo) + 12] + [p(x) for x in up] + [p(x) + 12 for x in up[1:]]
        for k in range(16 if z else 8): q.note('harp', t + k * (.25 if z else .5), 1, pat[[0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 4, 5, 6, 7][k]], 48 + 9 * z)
    q.line('flute', 1, 'A5:1.5 F#5:.5 E5:1', 62)
    for k in range(32): q.note('timp', 12 + k * .25, .3, 'B2' if k < 0 else ('G2' if k < 16 else 'E2'), 24 + k * 1.7)
    q.line('vln', 12, 'B5:2 A5:1 G5:1 B5:2 D6:2', 82); q.line('vln', 20, 'F#6:3 E6:1 D6:2 B5:2 A5:4', 86); q.line('vln', 20, 'F#5:3 E5:1 D5:2 B4:2 A4:4', 78); q.line('trpt', 20, 'D4:1.5 E4:.5 F#4:1 A4:1', 74)
    q.note('crash', 20, 3, 49, 62); q.note('glock', 20, 2, 'D6', 70); q.note('glock', 28, 3, 'A5', 58)
    save('lift', q.render(27.5), -17, 96, 3)

def lull():
    """The arrival: one light becomes a world. Climbs for three bars, opens wide, then sets the ship down softly (30 s)."""
    q = Part(9); bars = [('G1', 'G3 B3 D4 G4'), ('Bb1', 'F3 Bb3 D4 F4'), ('C2', 'G3 C4 E4 G4'), ('D2', 'D3 A3 D4 F#4'), ('F#2', 'D3 A3 D4 A4'), ('G1', 'G3 B3 D4 G4'), ('A1', 'E3 A3 D4 E4'), ('D2', 'D3 A3 D4 F#4')]; big = [0, 1, 2, 3, 3, 2, 1, 0]
    for b, (lo, up) in enumerate(bars):
        up = up.split(); t = b * 4; z = big[b]; d = 8 if b == 7 else 4.08
        q.note('cello', t, d, p(lo) + 12, 52 + 14 * z); q.note('bass', t, d, lo, 48 + 16 * z)
        for n in up: q.note('vla', t, d, n, 48 + 13 * z)
        if z >= 2 or b == 1:
            for n in up[1:]: q.note('horn', t, d, n, 60 + 9 * z); q.note('choir', t, d, p(n) + 12, 62 + 10 * z)
        pat = [p(lo) + 12] + [p(x) for x in up] + [p(x) + 12 for x in up[1:]]
        for k in range(16 if z else 8): q.note('harp', t + k * (.25 if z else .5), 1.2, pat[[0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 4, 5, 6, 7][k]], 48 + 10 * z)
    for k in range(48): q.note('timp', k * .25, .3, 'G2' if k < 16 else ('Bb2' if k < 32 else 'C3'), 18 + k * 1.5)
    q.line('vln', 0, 'D5:2 G5:2 F5:2 Bb5:2 C6:2 E6:2', 78); q.line('vln', 12, 'D6:1.5 E6:.5 F#6:1 A6:1 A6:1.5 G6:.5 F#6:2 D6:2 B5:2 A5:4', 92); q.line('vln', 12, 'D5:1.5 E5:.5 F#5:1 A5:1 A5:1.5 G5:.5 F#5:2 D5:2 B4:2 A4:4', 84); q.line('horn', 12, 'D4:1.5 E4:.5 F#4:1 A4:1 A4:1.5 G4:.5 F#4:2', 92); q.line('trpt', 12, 'D4:1.5 E4:.5 F#4:1 A4:1', 84)
    q.line('solo', 28, 'F#5:1.5 E5:.5 D5:4', 62); q.line('flute', 28, '-:2 A5:1 D6:3', 54)
    q.note('crash', 12, 4, 49, 74); q.note('timp', 12, 1.5, 'D3', 96)
    for k, n in enumerate([50, 54, 57, 62, 66, 69, 74, 78, 81, 86]): q.note('harp', 29 + k * .14, 3, n, 60)
    for t, n in [(12, 'D6'), (20, 'B5'), (29, 'D6'), (31, 'A5')]: q.note('glock', t, 3, n, 62)
    save('lull', q.render(31), -16, 96, 4)

os.makedirs(OUT, exist_ok=True)
layer('air', air, -25); layer('bells', bells, -27, 64); layer('thread', thread, -23); layer('weave', weave, -26); layer('turning', turning, -27, 64); layer('wide', wide, -23); lift(); lull()
