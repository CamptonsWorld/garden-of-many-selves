"""Render every line Lumina speaks on the site in her chosen voice (Hush) as small MP3s.

Usage: python tools/lumina-voice/voice_site.py .   (from the repo root, with Voicebox open)
Reads the lines from ui/garden-ui.js (SAY, WELCOME) and ui/journey.js (lumina, mapSay), renders each
through the local Voicebox API with the "Lumina · Hush" profile, and writes
<site>/ui/voice/<fnv1a hash of the line>.mp3. Lines that already have a clip are skipped;
clips for lines the site no longer says are removed. Needs lameenc, numpy, soundfile.

It also writes ui/voice/mouth.json: for each clip, how open her mouth is 25 times a second (one digit 0-9 per
frame, from the clip's loudness), which her talking portrait in the welcome follows. Voicebox is only needed
when a line has no clip yet.
"""
import io
import re
import sys
from pathlib import Path

import lameenc
import numpy as np
import soundfile as sf

import json
import time
import urllib.error
import urllib.request

API = "http://127.0.0.1:17493"
PROFILE = "Lumina · Hush"  # a Voicebox preset profile: Kokoro 82M, voice af_nicole
VOICE = {"engine": "kokoro"}


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            raw = r.read()
            ctype = r.headers.get("Content-Type", "")
            return json.loads(raw) if "json" in ctype else raw
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{method} {path} -> {e.code}: {e.read().decode(errors='replace')}")


def render(pid, v, line, out):
    body = {"profile_id": pid, "text": line["text"], "language": "en",
            "engine": v["engine"], "seed": 7}
    if v["engine"] == "qwen_voice_design":
        body["model_size"] = "1.7B"
    gid = call("POST", "/generate", body)["id"]
    for _ in range(600):
        g = call("GET", f"/history/{gid}")
        if g.get("status") == "completed":
            out.write_bytes(call("GET", f"/audio/{gid}"))
            return g.get("duration")
        if g.get("status") == "failed":
            raise RuntimeError(g.get("error"))
        time.sleep(1)
    raise RuntimeError("timed out")


def fnv1a(text):
    """Same hash as voiceKey() in ui/garden-ui.js: FNV-1a 32 over UTF-16 code units."""
    h = 0x811C9DC5
    b = text.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return format(h, "08x")


def block(src, start):
    i = src.index(start)
    return src[i:src.index("\n};", i)]


def lines(site):
    ui = (site / "ui" / "garden-ui.js").read_text(encoding="utf-8")
    jr = (site / "ui" / "journey.js").read_text(encoding="utf-8")
    first = re.compile(r'^ "?[\w-]+"?:\["((?:[^"\\]|\\.)*)"', re.M)
    out = first.findall(block(ui, "const SAY={")) + first.findall(block(jr, "const lumina={"))
    out += re.findall(r'const mapSay=\["((?:[^"\\]|\\.)*)"', jr)
    w = ui[ui.index("WELCOME=["):]
    out += re.findall(r'"((?:[^"\\]|\\.)*)"', w[:w.index("];")])
    return list(dict.fromkeys(t.replace('\\"', '"') for t in out))


def to_mp3(wav_bytes):
    data, rate = sf.read(io.BytesIO(wav_bytes), dtype="float32", always_2d=True)
    mono = data.mean(axis=1)
    pcm = (np.clip(mono, -1, 1) * 32767).astype("<i2").tobytes()
    enc = lameenc.Encoder()
    enc.set_bit_rate(48)
    enc.set_in_sample_rate(rate)
    enc.set_channels(1)
    enc.set_quality(2)
    return enc.encode(pcm) + enc.flush()


FPS = 25


def mouth(mp3):
    """How open her mouth is through a clip: a digit 0-9 per 1/25 s, from the loudness against the clip's peak."""
    data, rate = sf.read(str(mp3), dtype="float32", always_2d=True)
    mono = data.mean(axis=1)
    hop = rate // FPS
    n = len(mono) // hop
    rms = np.sqrt(np.square(mono[: n * hop]).reshape(n, hop).mean(axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    open_ = np.clip((db - np.percentile(db, 95) + 24) / 22, 0, 1)
    # lips close a little more slowly than they open
    for i in range(1, n):
        open_[i] = max(open_[i], open_[i - 1] * 0.55)
    return "".join(str(min(9, int(x * 10))) for x in open_)


def main():
    site = Path(sys.argv[1]).resolve()
    out = site / "ui" / "voice"
    out.mkdir(parents=True, exist_ok=True)
    pid = None
    want = {}
    for text in lines(site):
        key = fnv1a(text)
        want[key] = text
        mp3 = out / f"{key}.mp3"
        if mp3.exists():
            continue
        if pid is None:
            pid = {p["name"]: p["id"] for p in call("GET", "/profiles")}[PROFILE]
        tmp = out / f"{key}.wav"
        render(pid, VOICE, {"text": text}, tmp)
        mp3.write_bytes(to_mp3(tmp.read_bytes()))
        tmp.unlink()
        print(f"{key}  {mp3.stat().st_size // 1024:>4} KB  {text[:60]}", flush=True)
    for old in out.glob("*.mp3"):
        if old.stem not in want:
            old.unlink()
            print("removed", old.name)
    mouths = {key: mouth(out / f"{key}.mp3") for key in sorted(want)}
    (out / "mouth.json").write_text(json.dumps(mouths, separators=(",", ":")), encoding="utf-8")
    print(len(want), "lines voiced")


if __name__ == "__main__":
    main()
