# Oracle recordings

The painted and 3D tables offer written reflections. For free recordings, point visitors to Dani’s public YouTube Live page. Only use an individual YouTube link when Dani approves that video. Never mirror a recording, poster or thumbnail, provide a download, or fall back to a local file.

Keep originals outside this repository. After staging files and before committing, run `python3 tools/check-recordings.py`. It rejects reserved paths and exact copies of known assets under other names. Review new media manually because edits and re-encoding change a file’s fingerprint.

CI runs after a push. It cannot prevent exposure in a public branch or remove past copies. Require the check before merging and restrict direct pushes. The owner must handle history and hosting separately.
