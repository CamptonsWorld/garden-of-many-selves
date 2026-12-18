# Lumina's voice

Each MP3 here is one line Lumina says in her guide panel, rendered ahead of time in her
chosen voice, **Hush**. A file is named for its line: the FNV-1a hash that `voiceKey()` in
`ui/garden-ui.js` takes of the exact text. When the Garden's sound is on, the panel plays
the clip for a line, and falls back to the browser's own voice for a line with no clip.

## Where the voice comes from

- Model: [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) by hexgrad, Apache License 2.0
  (commercial and public use allowed), voice `af_nicole`
- Rendered locally with [Voicebox](https://github.com/jamiepine/voicebox) (MIT), preset
  profile "Lumina · Hush"

## After changing what Lumina says

Her lines live in `SAY` and `WELCOME` in `ui/garden-ui.js` and in `lumina` and `mapSay` in `ui/journey.js`.
A changed line has no clip until it is rendered again, so it is spoken by the browser voice.
To render it, open Voicebox (with the "Lumina · Hush" profile), then from the repo root:

```
pip install lameenc numpy soundfile
python tools/lumina-voice/voice_site.py .
```

The script renders only lines that have no clip, and removes clips for lines the site no
longer says.

## Lip movement

The welcome and guide use the clip's playback time to follow two curves in
`mouth.json`. The main digit strings control jaw opening. The `_round` strings
estimate lip rounding. Each digit represents 40 ms. Both curves are derived
locally from the audio, so they approximate the sounds without phoneme labels.
To update only these curves after changing recordings, run
`python tools/lumina-voice/voice_site.py . --measure-only`. This requires the
same Python packages as above and works with Voicebox closed.
