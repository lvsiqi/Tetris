# Local sound samples (not committed)

This folder is for **your own local audio files**. Audio files are ignored by git;
only this README and `manifest.json` are tracked.

The game automatically uses a sample if it is listed in `manifest.json`, otherwise it
falls back to the built-in synth engine.

## Manifest

`manifest.json` maps a sound key to a file and an optional gain:

```json
{
  "move":    { "file": "sounds/local/move.ogg",    "gain": 1.0 },
  "rotate":  { "file": "sounds/local/rotate.ogg",  "gain": 1.0 },
  "land":    { "file": "sounds/local/land.ogg",    "gain": 1.0 },
  "hold":    { "file": "sounds/local/hold.ogg",    "gain": 1.0 },
  "lock":    { "file": "sounds/local/lock.ogg",    "gain": 1.0 },
  "hardDrop":{ "file": "sounds/local/harddrop.ogg","gain": 1.0 },
  "clear1":  { "file": "sounds/local/clear1.ogg",  "gain": 1.0 },
  "clear2":  { "file": "sounds/local/clear2.ogg",  "gain": 1.0 },
  "clear3":  { "file": "sounds/local/clear3.ogg",  "gain": 1.0 },
  "clear4":  { "file": "sounds/local/clear4.ogg",  "gain": 1.0 },
  "receive": { "file": "sounds/local/receive.ogg", "gain": 1.0 },
  "explode": { "file": "sounds/local/explode.ogg", "gain": 1.0 },
  "milestone": { "file": "sounds/local/milestone.ogg", "gain": 1.0 },
  "gameOver":  { "file": "sounds/local/gameover.ogg",  "gain": 1.0 },
  "pause":     { "file": "sounds/local/pause.ogg",     "gain": 1.0 },
  "resume":    { "file": "sounds/local/resume.ogg",    "gain": 1.0 }
}
```

- File paths are resolved relative to the app page.
- Samples are normalized to a common peak before playback, so `gain` is a relative trim.
- Only add audio you have the right to use. The repository does not ship these files.
