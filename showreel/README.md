# Showreel: «Научу работать с Claude»

Vertical 1080×1920 promo video (≈63 s, 30 fps) for entrepreneurs in Bishkek: voice-over, music and an animated showreel of real works made in Claude.

## Pipeline

| Step | Command | Output |
|---|---|---|
| Capture works (screenshots of artifacts) | `node tools/capture.js <siteDir> captures/<id>` | `captures/<id>/*.png` |
| Cut the voice-over, word timings (take B + re-recorded lines: apps/video/meta take C, auto/quality take D, offer/cred take E, cost take F, result take G) | `python3 tools/assemble_vo.py` | `build/vo.wav`, `build/timing.json` |
| Lengthen the music by one 4-bar phrase, beat grid | `python3 tools/extend_music.py` | `build/music.wav`, `build/beats.json` |
| Series clips → vertical 9:16 frames (from the downloaded ElevenLabs renders) | `python3 tools/clips_vertical.py <dir of mp4s>` | `video/assets/clips/<slug>/f*.jpg` |
| Prepare images + data manifest | `python3 tools/build_data.py` | `video/assets/w/`, `video/data.js` |
| Scene cuts + sound-effect events | `node tools/events.js` | `build/events.json` |
| Synthesize sound effects | `python3 tools/sfx.py` | `build/sfx.wav` |
| Mix voice + music + SFX, −14 LUFS | `tools/mix.sh` | `build/mix.wav` |
| Render frames (GSAP timeline, Playwright) | `node tools/render.js --workers 4` | `build/frames/` |
| Encode | `tools/encode.sh out/showreel.mp4` | `out/showreel.mp4` |

`video/index.html` is the whole animation: one paused GSAP timeline (`main.js` = engine, hook and intro; `scenes.js` = categories; `finale.js` = quality → CTA) driven by `window.seek(t)`. `video/plan.js` says which work appears in which scene; `exclude` lists works that must never be shown.

Voice-over and music: ElevenLabs (voice «Fil», eleven_v4; music eleven_music_v2_5).
