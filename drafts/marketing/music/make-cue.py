#!/usr/bin/env python3
"""Lantern Walk: an original music cue for the Garden's short vertical films.

Every sound is made here from sine waves and noise: no samples, no recordings, and no melody taken from anywhere
else, so the films can be posted without a claim on their sound. 96 beats a minute, four beats to a bar: a bar is
2.5 seconds, which is what the films cut to (drafts/marketing/films/).

    python3 make-cue.py                 lantern-walk.ogg (30 s, twelve bars), lantern-walk-15.ogg (15 s, six bars)
                                        and lantern-walk-37.ogg (37.5 s, fifteen bars, for a film with a voice over it)
    python3 make-cue.py --wav           keep the .wav files as well

Needs numpy, and ffmpeg on the path to make the .ogg (without it the .wav is kept).
Made with AI assistance for the Garden of Many Selves; a person listens and approves before it is used.
"""
import shutil, subprocess, sys, wave
from pathlib import Path
import numpy as np

SR = 44100
BPM = 96
BEAT = 60 / BPM
BAR = 4 * BEAT
STEP = BEAT / 2                      # the melody moves in eighth notes
rng = np.random.default_rng(1219)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NOTE = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def midi(name):
    return NOTE[name[:-1]] + 12 * (int(name[-1]) + 1)

# ---- the twelve bars: a chord each, and the tune over it (eighth-note step, note) ----------------------------------
BARS = [
    dict(chord=('D2', ['D3', 'A3', 'D4', 'F#4', 'E5']), tune=[(0, 'A4'), (2, 'D5'), (3, 'F#5'), (5, 'E5'), (6, 'D5')], feel='open'),
    dict(chord=('G2', ['G3', 'D4', 'G4', 'B4', 'A5']), tune=[(0, 'B4'), (2, 'D5'), (3, 'G5'), (5, 'F#5'), (6, 'D5'), (7, 'E5')], feel='open'),
    dict(chord=('B1', ['B2', 'F#3', 'B3', 'D4', 'F#4']), tune=[(0, 'F#5'), (2, 'B4'), (3, 'D5'), (4, 'F#5'), (6, 'E5')], feel='walk'),
    dict(chord=('G2', ['G3', 'D4', 'G4', 'B4', 'D5']), tune=[(0, 'D5'), (1, 'E5'), (2, 'G5'), (4, 'B5'), (6, 'A5'), (7, 'G5')], feel='walk'),
    dict(chord=('D2', ['D3', 'A3', 'D4', 'F#4', 'A4']), tune=[(0, 'A5'), (3, 'F#5'), (4, 'D5'), (6, 'E5')], feel='rest'),
    dict(chord=('A2', ['A3', 'E4', 'A4', 'C#5', 'E5']), tune=[(0, 'E5'), (2, 'C#5'), (3, 'E5'), (4, 'A5'), (6, 'E5')], feel='rest'),
    dict(chord=('B1', ['B2', 'F#3', 'B3', 'D4', 'F#4']), tune=[(0, 'B4'), (1, 'D5'), (2, 'F#5'), (3, 'B5'), (4, 'A5'), (5, 'B5'), (6, 'D6'), (7, 'E6')], feel='lift'),
    dict(chord=('G2', ['G3', 'D4', 'G4', 'B4', 'D5']), tune=[(0, 'D6'), (2, 'B5'), (3, 'G5'), (4, 'B5'), (5, 'D6'), (7, 'B5')], feel='play'),
    dict(chord=('A2', ['A3', 'E4', 'A4', 'C#5', 'E5']), tune=[(0, 'C#6'), (2, 'A5'), (3, 'E5'), (4, 'A5'), (5, 'C#6'), (6, 'E6'), (7, 'C#6')], feel='play'),
    dict(chord=('D2', ['D3', 'A3', 'D4', 'F#4', 'A4']), tune=[(0, 'D6'), (1, 'A5'), (2, 'F#5'), (3, 'A5'), (4, 'D6'), (6, 'F#6'), (7, 'E6')], feel='warm'),
    dict(chord=('G2', ['G3', 'D4', 'G4', 'B4', 'E5']), tune=[(0, 'D6'), (2, 'B5'), (3, 'G5'), (4, 'E6'), (5, 'C#6'), (6, 'A5'), (7, 'C#6')], feel='warm'),
    dict(chord=('D2', ['D3', 'A3', 'D4', 'F#4', 'A4']), tune=[(0, 'D6'), (1, 'A5'), (2, 'F#5'), (4, 'D5')], feel='end'),
]
# what plays in each feel: kick, shaker, tick (a soft knock on 2 and 4), bass, bells (a second voice an octave up)
FEEL = {
    'open': dict(kick=0.0, shaker=0.0, tick=0.0, bass=0.35, bells=0.0, tune=0.9),
    'walk': dict(kick=0.8, shaker=0.5, tick=0.0, bass=0.8, bells=0.0, tune=1.0),
    'rest': dict(kick=0.0, shaker=0.25, tick=0.0, bass=0.5, bells=0.6, tune=0.8),
    'lift': dict(kick=0.5, shaker=0.7, tick=0.0, bass=0.7, bells=0.5, tune=1.0),
    'play': dict(kick=1.0, shaker=0.8, tick=0.8, bass=1.0, bells=0.4, tune=1.0),
    'warm': dict(kick=0.9, shaker=0.6, tick=0.6, bass=0.9, bells=0.7, tune=1.0),
    'end': dict(kick=0.0, shaker=0.0, tick=0.0, bass=0.6, bells=1.0, tune=0.9),
}

# ---- the instruments -------------------------------------------------------------------------------------------------
def t_(seconds): return np.arange(int(seconds * SR)) / SR

def pluck(f, seconds=1.6, bright=1.0):
    """A thumb piano: a sine with a quick, bright start that falls away."""
    t = t_(seconds)
    body = np.sin(2 * np.pi * f * t + 1.6 * bright * np.exp(-t * 22) * np.sin(2 * np.pi * f * 3.0 * t))
    tine = 0.22 * bright * np.sin(2 * np.pi * f * 5.43 * t) * np.exp(-t * 30)
    return (body * np.exp(-t * (3.2 + f / 500)) + tine) * np.minimum(1, t / 0.003)

def bell(f, seconds=3.0):
    t = t_(seconds)
    out = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1.0, 1.6), (2.76, 0.35, 3.2), (5.4, 0.16, 5.5), (8.93, 0.06, 8)])
    return out * np.minimum(1, t / 0.002)

def pad(f, seconds, swell=1.2):
    """A warm held note: a few slightly detuned voices, soft on top."""
    t = t_(seconds)
    out = np.zeros_like(t)
    for cents, pan in [(-7, 0), (0, 0), (6, 0)]:
        g = f * 2 ** (cents / 1200)
        out += sum(np.sin(2 * np.pi * g * k * t + rng.uniform(0, 6.28)) / k ** 1.9 for k in (1, 2, 3, 4))
    env = np.minimum(1, t / swell) ** 1.5 * np.minimum(1, (seconds - t) / 0.9).clip(0) ** 1.2
    return out / 3 * env * (1 + 0.06 * np.sin(2 * np.pi * 0.31 * t))

def bass(f, seconds=1.1):
    t = t_(seconds)
    return (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6)) * np.exp(-t * 2.6) * np.minimum(1, t / 0.008)

def kick():
    t = t_(0.32)
    return np.sin(2 * np.pi * (46 * t + (110 - 46) / 26 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11) * np.minimum(1, t / 0.002)

def noise_band(seconds, lo, hi):
    n = int(seconds * SR)
    spec = np.fft.rfft(rng.standard_normal(n))
    fr = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.exp(-0.5 * ((np.log(np.maximum(fr, 1)) - np.log(np.sqrt(lo * hi))) / (np.log(hi / lo) / 2.4)) ** 2)
    out = np.fft.irfft(spec, n)
    return out / (np.abs(out).max() + 1e-9)

def shaker(strength=1.0):
    t = t_(0.09)
    return noise_band(0.09, 5200, 11000) * np.exp(-t * 55) * np.minimum(1, t / 0.004) * strength

def tick():
    t = t_(0.12)
    return (0.6 * noise_band(0.12, 1400, 3600) * np.exp(-t * 60) + 0.5 * np.sin(2 * np.pi * 620 * t) * np.exp(-t * 45)) * np.minimum(1, t / 0.001)

def put(mix, sound, at, gain=1.0, pan=0.0):
    """Adds a sound to the stereo mix at `at` seconds; pan -1 (left) to 1 (right)."""
    i = int(at * SR)
    if i >= mix.shape[1]: return
    s = sound[: mix.shape[1] - i] * gain
    a = (pan + 1) * np.pi / 4
    mix[0, i:i + len(s)] += s * np.cos(a)
    mix[1, i:i + len(s)] += s * np.sin(a)

def room(mix, seconds=2.2, wet=0.26):
    """A small warm room: the mix played through a falling wash of noise (one for each ear)."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = mix.copy()
    for ch in (0, 1):
        ir = noise_band(seconds, 300, 5200) * np.exp(-t * 3.1) * np.minimum(1, t / 0.012)
        size = mix.shape[1] + n
        wetted = np.fft.irfft(np.fft.rfft(mix[ch], size) * np.fft.rfft(ir, size), size)[: mix.shape[1]]
        out[ch] += wet * wetted / (np.abs(wetted).max() + 1e-9) * np.abs(mix[ch]).max()
    return out

# ---- putting a cue together ----------------------------------------------------------------------------------------------
def cue(order, tail=0.0):
    total = len(order) * BAR + tail
    dry = np.zeros((2, int(total * SR)))     # close sounds: kick, bass
    air = np.zeros((2, int(total * SR)))     # sounds that sit in the room
    for b, index in enumerate(order):
        bar, at = BARS[index], b * BAR
        f = FEEL[bar['feel']]
        root, tones = bar['chord']
        last = b == len(order) - 1
        # the held chord (it swells in on the very first bar, and rings on at the end)
        for k, name in enumerate(tones):
            put(air, pad(hz(midi(name)), BAR + (1.6 if last else 0.5), swell=1.4 if b == 0 else 0.5), at, 0.11 * (0.6 if k < 2 else 1.1), pan=(k - 2) * 0.28)
        # the bass: the root on one, again before three, a fifth to lead on
        if f['bass']:
            r = hz(midi(root))
            put(dry, bass(r, 1.4), at, 0.4 * f['bass'])
            if bar['feel'] not in ('open', 'end'):
                put(dry, bass(r, 0.8), at + 1.5 * BEAT, 0.28 * f['bass'])
                put(dry, bass(r * 1.5, 0.7), at + 3 * BEAT, 0.25 * f['bass'])
        for beat in range(4):
            if f['kick'] and beat in (0, 2): put(dry, kick(), at + beat * BEAT, 0.55 * f['kick'])
            if f['kick'] > 0.85 and beat == 3: put(dry, kick(), at + 3.5 * BEAT, 0.3)
            if f['tick'] and beat in (1, 3): put(air, tick(), at + beat * BEAT, 0.2 * f['tick'], pan=0.15)
            if f['shaker']:
                for half in (0, 1):
                    put(air, shaker(1.0 if half else 0.55), at + (beat + half / 2) * BEAT + (0.012 if half else 0), 0.17 * f['shaker'], pan=-0.35 if half else 0.35)
        # the tune, on the thumb piano, each note leaning a little left or right; bells double it up high where asked
        for step, name in bar['tune']:
            m = midi(name)
            when = at + step * STEP + (0.006 if step % 2 else 0)
            put(air, pluck(hz(m), 1.8, bright=1.0 if step % 2 == 0 else 0.7), when, 0.36 * f['tune'], pan=0.25 * np.sin(step * 1.7 + b))
            if f['bells'] and step % 2 == 0: put(air, bell(hz(m + 12), 2.6), when, 0.075 * f['bells'], pan=-0.3 * np.sin(step + b))
        if bar['feel'] == 'lift':   # a rising shimmer into the next part
            t = t_(BAR)
            put(air, noise_band(BAR, 2500, 9000) * (t / BAR) ** 2.5 * 0.5, at, 0.09)
        if last:                    # the last chord, spread on bells, left to ring
            for k, name in enumerate(['D5', 'A5', 'F#6', 'D6']): put(air, bell(hz(midi(name)), 3.5), at + k * 0.045, 0.1, pan=(k - 1.5) * 0.4)
    mix = dry + room(air)
    mix = np.tanh(mix * 1.25) / np.tanh(1.25)                    # a soft ceiling
    mix *= 0.84 / np.abs(mix).max()
    n = mix.shape[1]
    fade = int(0.02 * SR)
    mix[:, :fade] *= np.linspace(0, 1, fade)
    mix[:, n - int(0.35 * SR):] *= np.linspace(1, 0, int(0.35 * SR)) ** 1.5
    return mix

def save(mix, name, keep_wav):
    here = Path(__file__).resolve().parent
    wav = here / f'{name}.wav'
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix.T * 32767).astype('<i2').tobytes())
    if shutil.which('ffmpeg'):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-c:a', 'libvorbis', '-q:a', '6',
                        '-metadata', 'title=Lantern Walk', '-metadata', 'artist=Garden of Many Selves',
                        '-metadata', 'comment=Original, synthesised. Human-led, AI-assisted.', str(here / f'{name}.ogg')], check=True)
        if not keep_wav: wav.unlink()
    print(f'{name}: {mix.shape[1] / SR:.1f} s')

if __name__ == '__main__':
    keep = '--wav' in sys.argv
    save(cue(list(range(12))), 'lantern-walk', keep)                 # 30 s: the whole walk
    save(cue([0, 1, 7, 8, 9, 11]), 'lantern-walk-15', keep)          # 15 s: the opening, the playful part, home
    save(cue([0, 1, 2, 3, 4, 5, 2, 3, 6, 7, 8, 9, 10, 9, 11]), 'lantern-walk-37', keep)   # 37.5 s: the walk with a second look round, to sit under a voice
