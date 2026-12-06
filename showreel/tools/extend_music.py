#!/usr/bin/env python3
"""Lengthen the music bed by one 4-bar phrase so it still covers the (longer) voice-over, and write its beat grid.

The track (audio/music_2.mp3, 118.0 BPM, first downbeat at 8.151 s) repeats a 4-bar harmonic period (D D G G). The phrase in
DUP is played twice: bars 8-11 (24.42 s), the period whose first bar is closest to the bar that follows it (bar 12), so the one new
join (bar 11 -> bar 8) sounds like the original bar 11 -> bar 12. 20 ms crossfade; whole bars keep every later beat on the grid.
Writes build/music.wav (48 kHz stereo) and build/beats.json (music time; the video adds MUSIC_OFFSET).
"""
import json, os, subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR, BPM, FIRST, N_BEATS = 48000, 118.0, 8.151, 85  # grid fitted to the original track's onsets (118.0 BPM; 85 beats up to the outro)
P = 60 / BPM
DUP = [(8, 4)]  # (first bar, number of bars) to play twice; 0-based bar indices from FIRST
INSERT = sum(n for _, n in DUP)  # bars added

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(ROOT, 'audio', 'music_2.mp3'), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2)
f = int(0.02 * SR)
w = np.sin(np.linspace(0, np.pi / 2, f))[:, None]
y = x
for k, n in sorted(DUP, reverse=True):  # latest first, so earlier bar positions stay valid
    t0 = FIRST + k * 4 * P               # start of the phrase that is repeated
    t1 = t0 + n * 4 * P                  # where its copy is spliced in
    a, b = int(round(t0 * SR)), int(round(t1 * SR))
    y = np.concatenate([y[:b], y[b:b + f] * w[::-1] + y[a:a + f] * w, y[a + f:]])
y = y.astype(np.float32)
os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s24le',
                os.path.join(ROOT, 'build', 'music.wav')], input=y.tobytes(), check=True)
beats = [round(FIRST + k * P, 3) for k in range(N_BEATS + 4 * INSERT)]
json.dump({'bpm': BPM, 'beats': beats}, open(os.path.join(ROOT, 'build', 'beats.json'), 'w'))
print(f'music {len(x) / SR:.2f}s -> {len(y) / SR:.2f}s (bars {DUP} repeated), beats {beats[0]}..{beats[-1]} ({len(beats)})')
