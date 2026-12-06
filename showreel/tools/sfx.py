#!/usr/bin/env python3
"""Synthesize the sound-effects track from build/events.json -> build/sfx.wav (48 kHz stereo)."""
import json, os, wave
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SR = 48000
rng = np.random.default_rng(7)
ev = json.load(open(os.path.join(ROOT, 'build', 'events.json')))
END = ev['end'] + 0.5
N = int(END * SR)
L = np.zeros(N); R = np.zeros(N)


def t_(d):
    return np.arange(int(d * SR)) / SR


def onepole_lp(x, fc):
    """time-varying one-pole lowpass; fc array (Hz) or scalar"""
    fc = np.broadcast_to(np.asarray(fc, dtype=float), x.shape)
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a[i]) * x[i] + a[i] * s
        y[i] = s
    return y


def band(x, lo, hi):
    return onepole_lp(x, hi) - onepole_lp(x, lo)


def whoosh(d=0.6, peak=0.62, lo0=300, hi0=900, lo1=900, hi1=5000, rev=False):
    t = t_(d); n = len(t); u = t / d
    env = np.where(u < peak, (u / peak) ** 2.2, np.exp(-(u - peak) / (1 - peak) * 4.5))
    k = np.clip(u / peak, 0, 1)
    sweep = np.sin(np.pi * k / 2) if not rev else k ** 2
    lo = lo0 + (lo1 - lo0) * sweep; hi = hi0 + (hi1 - hi0) * sweep
    x = band(rng.standard_normal(n), lo, hi) * env
    return x / (np.abs(x).max() + 1e-9)


def pop(f0=880, f1=420, d=0.16):
    t = t_(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.025)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.045)
    x[:int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return x


def tick(f=2600, d=0.06):
    t = t_(d)
    x = np.sin(2 * np.pi * f * t) * np.exp(-t / 0.012) + 0.4 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t / 0.008)
    return x / np.abs(x).max()


def keyclick():
    t = t_(0.05)
    n = rng.standard_normal(len(t)) * np.exp(-t / 0.004)
    n = band(n, 1800, 6500)
    th = np.sin(2 * np.pi * (140 + rng.uniform(-20, 20)) * t) * np.exp(-t / 0.01) * 0.5
    x = n / (np.abs(n).max() + 1e-9) + th
    return x / np.abs(x).max()


def uiclick():
    t = t_(0.09)
    x = np.sin(2 * np.pi * 1250 * t) * np.exp(-t / 0.01) + 0.8 * np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.025)
    return x / np.abs(x).max()


def bell(f, d=1.1):
    t = t_(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t / (0.35 / m ** 0.5)) for m, a in [(1, 1), (2.0, 0.35), (3.01, 0.18), (4.2, 0.08)])
    x[:int(0.003 * SR)] *= np.linspace(0, 1, int(0.003 * SR))
    return x


def ding():
    a = bell(1046.5); b = bell(1568.0)
    out = np.zeros(len(a) + int(0.11 * SR))
    out[:len(a)] += a * 0.8
    out[int(0.11 * SR):int(0.11 * SR) + len(b)] += b
    return out / np.abs(out).max()


def shimmer(d=1.6):
    t = t_(d); u = t / d
    env = np.where(u < 0.25, u / 0.25, np.exp(-(u - 0.25) * 3.2))
    x = sum(np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (0.6 + 0.4 * np.sin(2 * np.pi * (5 + i) * t)) for i, f in enumerate([1760, 2217, 2637, 3520, 4434]))
    x = x * env
    return x / np.abs(x).max()


def impact(d=1.2):
    t = t_(d)
    f = 42 + 60 * np.exp(-t / 0.06)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.35)
    n = onepole_lp(rng.standard_normal(len(t)), 900) * np.exp(-t / 0.05)
    x = body + 0.8 * n / (np.abs(n).max() + 1e-9)
    return x / np.abs(x).max()


def place(sig, t, gain, pan=0.0):
    i = int(round(t * SR))
    if i < 0:
        sig = sig[-i:]; i = 0
    j = min(N, i + len(sig))
    if j <= i:
        return
    s = sig[:j - i] * gain
    L[i:j] += s * np.sqrt(0.5 * (1 - pan)); R[i:j] += s * np.sqrt(0.5 * (1 + pan))


# level of each type relative to each other (linear)
LEVEL = {'whoosh': 0.55, 'swish': 0.32, 'pop': 0.42, 'tick': 0.22, 'type': 0.16, 'click': 0.4, 'ding': 0.38, 'shimmer': 0.22, 'suck': 0.5, 'impact': 0.7}

# whooshes into every scene change (peak lands on the cut)
order = sorted((k for k in ev['cuts'] if k != 'hook'), key=lambda k: ev['cuts'][k])  # scene order as the video cut it
drop = order[1]  # the cut after the intro lands on the music drop: a bigger whoosh
for k, key in enumerate(order):
    c = ev['cuts'][key]
    w = whoosh(0.6 if key != drop else 0.9, lo1=700 + 60 * (k % 4), hi1=4200 + 400 * (k % 3))
    peak = 0.62 * (0.6 if key != drop else 0.9)
    place(w, c - peak, LEVEL['whoosh'] * (1.25 if key == drop else 1), pan=(-0.25 if k % 2 else 0.25))

for e in ev['sfx']:
    ty, t, g = e['type'], e['t'], e.get('gain', 1)
    if ty == 'pop':
        sig = pop(f0=820 + rng.uniform(-80, 80), f1=400 + rng.uniform(-40, 40)); place(sig, t, LEVEL['pop'] * g, rng.uniform(-0.3, 0.3))
    elif ty == 'tick':
        place(tick(2400 + rng.uniform(-200, 300)), t, LEVEL['tick'] * g, rng.uniform(-0.4, 0.4))
    elif ty == 'type':
        place(keyclick(), t + rng.uniform(-0.01, 0.01), LEVEL['type'] * g, rng.uniform(-0.2, 0.2))
    elif ty == 'click':
        place(uiclick(), t, LEVEL['click'] * g)
    elif ty == 'ding':
        place(ding(), t, LEVEL['ding'] * g)
    elif ty == 'shimmer':
        place(shimmer(), t - 0.3, LEVEL['shimmer'] * g)
    elif ty == 'swish':
        place(whoosh(0.32, peak=0.5, lo0=800, hi0=2500, lo1=1500, hi1=7000), t - 0.16, LEVEL['swish'] * g, rng.uniform(-0.5, 0.5))
    elif ty == 'suck':
        place(whoosh(0.5, peak=0.92, lo0=200, hi0=600, lo1=1200, hi1=6000, rev=True), t, LEVEL['suck'] * g)
    elif ty == 'impact':
        place(impact(), t, LEVEL['impact'] * g)

st = np.stack([L, R], axis=1)
peak = np.abs(st).max()
st = st / peak * 0.5  # leave headroom; final level is set in the mix
with wave.open(os.path.join(ROOT, 'build', 'sfx.wav'), 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR)
    f.writeframes((st * 32767).astype('<i2').tobytes())
print('sfx.wav', round(END, 2), 's, events', len(ev['sfx']), 'peak before norm', round(peak, 3))
