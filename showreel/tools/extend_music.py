#!/usr/bin/env python3
"""Lengthen the music bed by one bar so it still covers the (longer) voice-over, and write its beat grid.

The track (audio/music_2.mp3, 117.75 BPM, first downbeat at 8.153 s) is built from pairs of near-identical bars; one more copy of
the bar that starts at 22.42 s is spliced in at 24.46 s with a 20 ms crossfade. Inserting a whole bar keeps every later beat on the grid.
Writes build/music.wav (48 kHz stereo) and build/beats.json (music time; the video adds MUSIC_OFFSET).
"""
import json, os, subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, BPM, FIRST, N_BEATS = 48000, 117.75, 8.153, 85  # grid measured on the original track (85 beats up to the outro)
P = 60 / BPM
DUP_BAR = 7  # 0-based bar index from FIRST: bar 7 starts at 22.42 s
INSERT = 1   # bars added

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'audio', 'music_2.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2)
t0 = FIRST + DUP_BAR * 4 * P          # start of the bar that is repeated
t1 = t0 + INSERT * 4 * P              # where its copy is spliced in
a, b = int(round(t0 * SR)), int(round(t1 * SR))
f = int(0.02 * SR)
w = np.sin(np.linspace(0, np.pi / 2, f))[:, None]
y = np.concatenate([x[:b], x[b:b + f] * w[::-1] + x[a:a + f] * w, x[a + f:]]).astype(np.float32)
os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le',
                os.path.join(ROOT, 'build', 'music.wav')], input=y.tobytes(), check=True)
beats = [round(FIRST + k * P, 3) for k in range(N_BEATS + 4 * INSERT)]
json.dump({'bpm': BPM, 'beats': beats}, open(os.path.join(ROOT, 'build', 'beats.json'), 'w'))
print(f'music {len(x) / SR:.2f}s -> {len(y) / SR:.2f}s (bar {t0:.3f}-{t1:.3f} repeated), beats {beats[0]}..{beats[-1]} ({len(beats)})')
