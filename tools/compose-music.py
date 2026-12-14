# Composed for PenGame Publishing, LLC: original music for Queen of the Seas, generated entirely by this
# script (no samples or outside recordings). Run: python3 tools/compose-music.py, then encode with
# ffmpeg -i /tmp/music/theme.wav -af volume=-2.7dB -c:a aac -b:a 128k sfx/music.m4a
# "Queen of the Seas" theme: original underwater loop, synthesized from scratch.
import numpy as np, wave
SR = 44100
BPM = 84
BEAT = 60 / BPM
BAR = 4 * BEAT
BARS = 16
N = int(round(BARS * BAR * SR))
rng = np.random.default_rng(20261213)
L = np.zeros(N); R = np.zeros(N)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def add(sig, start, pan=0.0, gain=1.0):
    """Add a mono signal at start seconds, wrapping around the loop end (seamless)."""
    i0 = int(round(start * SR)) % N
    sig = sig * gain
    lg, rg = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    n = len(sig); pos = 0
    while pos < n:
        a = (i0 + pos) % N; take = min(n - pos, N - a)
        L[a:a+take] += sig[pos:pos+take] * lg; R[a:a+take] += sig[pos:pos+take] * rg
        pos += take
def env(n, a, r, total):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4))
    rel_start = total - r
    e = np.where(t > rel_start, e * np.clip(1 - (t - rel_start) / r, 0, 1), e)
    return e

# ---- harmony: (bar, bars, bass root, pad voicing) ----
CH = [
 (0, 2, 38, [50, 57, 60, 64, 65]),   # Dm9
 (2, 2, 34, [53, 57, 62, 65, 69]),   # Bbmaj7
 (4, 2, 41, [57, 60, 64, 65, 72]),   # Fmaj7
 (6, 2, 36, [55, 60, 62, 64, 67]),   # Cadd9
 (8, 2, 43, [53, 58, 62, 65, 69]),   # Gm9
 (10, 2, 34, [53, 57, 62, 65, 70]),  # Bbmaj7
 (12, 1, 41, [57, 60, 64, 69]),      # Fmaj7
 (13, 1, 36, [55, 60, 64, 67]),      # C
 (14, 1, 33, [57, 62, 64, 69]),      # Asus4
 (15, 1, 33, [57, 61, 64, 69]),      # A
]

# ---- pad: detuned additive saws, soft low-pass by harmonic roll-off ----
for bar, nb, root, notes in CH:
    start = bar * BAR - 0.35; dur = nb * BAR + 1.1
    n = int(dur * SR); t = np.arange(n) / SR
    e = env(n, 0.9, 1.0, dur)
    for k, m in enumerate(notes):
        for det, pan in ((-0.07, -0.6), (0.0, 0.0), (0.06, 0.6)):
            f = hz(m) * 2 ** (det / 12)
            s = np.zeros(n)
            for h in range(1, 9):
                s += np.sin(2 * np.pi * f * h * t + h * 1.3 + k) / h ** 1.35
            trem = 1 + 0.08 * np.sin(2 * np.pi * 0.23 * t + k)
            add(s * e * trem, start, pan, 0.014)

# ---- bass: round sine with a touch of 2nd harmonic ----
for bar, nb, root, notes in CH:
    for b in range(nb):
        for beat, m, d in ((0, root, 2.6), (3, root + 7, 0.9)):
            st = (bar + b) * BAR + beat * BEAT; dur = d * BEAT
            n = int((dur + 0.3) * SR); t = np.arange(n) / SR
            f = hz(m)
            s = np.sin(2*np.pi*f*t) + 0.25*np.sin(4*np.pi*f*t) + 0.08*np.sin(6*np.pi*f*t)
            add(np.tanh(1.4 * s) * env(n, 0.03, 0.35, dur + 0.3), st, 0.0, 0.055)

# ---- harp arpeggios: plucked, bright attack, natural decay ----
def harp(m, dur=2.2):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.zeros(n)
    for h, a in ((1, 1), (2, .45), (3, .22), (4, .12), (5, .06)):
        s += a * np.sin(2*np.pi*f*h*(1 + 0.0004*h*h)*t) * np.exp(-t * (1.6 + 1.1*h))
    s *= np.minimum(1, t / 0.004)
    return s
for bar, nb, root, notes in CH:
    tones = sorted(set([notes[1], notes[2], notes[3], notes[-1], notes[1] + 12, notes[2] + 12]))
    pattern = [0, 1, 2, 3, 4, 3, 2, 1]
    for b in range(nb):
        g = bar + b
        step = 1.0 if g < 4 else 0.5            # quarter notes to start, then flowing eighths
        for i in range(int(4 / step)):
            m = tones[pattern[i % len(pattern)] % len(tones)] + (12 if g >= 8 and i % 4 == 2 else 0)
            st = g * BAR + i * step * BEAT
            vel = 0.85 if i % 2 == 0 else 0.6
            add(harp(m), st, -0.35 if i % 2 == 0 else 0.35, 0.12 * vel)

# ---- bells: sparse celesta sparkles (inharmonic partials) ----
def bell(m, dur=2.8):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = (np.sin(2*np.pi*f*t)*np.exp(-t*1.8) + .35*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*4)
         + .18*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*7))
    return s * np.minimum(1, t/0.002)
for bar, nb, root, notes in CH:
    for b in range(nb):
        g = bar + b
        for beat in (1.5, 3.5):
            if rng.random() < (0.45 if g < 8 else 0.7):
                m = notes[rng.integers(1, len(notes))] + 24
                add(bell(min(m, 93)), g * BAR + beat * BEAT, rng.uniform(-0.8, 0.8), 0.06)

# ---- lead: breathy flute-like melody over the second half ----
MEL = [  # (bar, beat, midi, beats)
 (8,0,74,1),(8,1,77,1),(8,2,81,2),(9,0,79,3),(9,3,77,1),
 (10,0,77,2),(10,2,74,1),(10,3,72,1),(11,0,74,4),
 (12,0,72,1),(12,1,69,1),(12,2,72,1),(12,3,76,1),(13,0,74,2),(13,2,72,2),
 (14,0,74,2),(14,2,76,2),(15,0,73,2),(15,2,76,2),
]
for bar, beat, m, beats in MEL:
    dur = beats * BEAT; n = int((dur + 0.25) * SR); t = np.arange(n) / SR
    f = hz(m) * (1 + 0.004 * np.sin(2*np.pi*5.2*t) * np.minimum(1, t/0.4))
    ph = 2*np.pi*np.cumsum(f)/SR
    s = np.sin(ph) + 0.18*np.sin(2*ph) + 0.06*np.sin(3*ph)
    breath = rng.normal(0, 1, n); breath = np.convolve(breath, np.ones(24)/24, 'same') * 0.35
    s = (s + breath * np.minimum(1, t/0.15)) * env(n, 0.08, 0.25, dur + 0.25)
    add(s, bar * BAR + beat * BEAT, 0.1, 0.10)

# ---- percussion: soft shaker eighths + gentle kick in the second half ----
sh_n = int(0.09 * SR); sh = rng.normal(0, 1, sh_n); sh = sh - np.convolve(sh, np.ones(6)/6, 'same')
sh *= np.exp(-np.arange(sh_n)/SR * 45)
for g in range(2, BARS):
    for i in range(8):
        add(sh, g*BAR + i*BEAT/2 + (0.012 if i % 2 else 0), 0.45, 0.022 if i % 2 else 0.034)
kn = int(0.5 * SR); kt = np.arange(kn)/SR
kick = np.sin(2*np.pi*np.cumsum(48 + 70*np.exp(-kt*30))/SR) * np.exp(-kt*7)
for g in range(8, BARS):
    add(kick, g*BAR, 0, 0.05); add(kick, g*BAR + 2.5*BEAT, 0, 0.028)

# ---- ocean: slow swells of filtered noise + bubbles ----
noise = rng.normal(0, 1, N)
# band-limited "surf" (about 90-700 Hz) instead of rumbly brown noise
lp = lambda x, k: np.convolve(x, np.ones(k)/k, 'same')
brown = lp(noise, 60) - lp(noise, 480)
brown /= np.abs(brown).max()
swell = 0.5 + 0.5*np.sin(2*np.pi*np.arange(N)/N*4 - np.pi/2)            # 4 swells per loop: seamless
L += brown * swell * 0.045; R += np.roll(brown, 2205) * swell * 0.045
for _ in range(26):
    st = rng.uniform(0, BARS*BAR); n = int(rng.uniform(0.04, 0.09)*SR); t = np.arange(n)/SR
    f0 = rng.uniform(500, 1100)
    s = np.sin(2*np.pi*np.cumsum(f0*(1 + 3*t/t[-1]))/SR) * np.sin(np.pi*t/t[-1])
    add(s, st, rng.uniform(-0.9, 0.9), 0.018)

# ---- reverb: circular convolution with a damped stereo tail (loop stays seamless) ----
def impulse(seed):
    r = np.random.default_rng(seed); n = int(3.2*SR); t = np.arange(n)/SR
    ir = r.normal(0, 1, n) * np.exp(-t*2.1)
    for _ in range(3): ir = np.convolve(ir, [0.25, 0.5, 0.25], 'same')   # darken
    return ir / np.sqrt((ir**2).sum())
def circ_conv(x, ir):
    m = 1 << int(np.ceil(np.log2(N + len(ir))))
    y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:N + len(ir) - 1]
    out = y[:N].copy(); tail = y[N:]; out[:len(tail)] += tail
    return out
wetL, wetR = circ_conv(L, impulse(1)), circ_conv(R, impulse(2))
L2 = L * 0.78 + wetL * 0.38; R2 = R * 0.78 + wetR * 0.38
# gentle high-shelf cut and bus glue
peak = max(np.abs(L2).max(), np.abs(R2).max())
L2 = L2 / peak * 0.89; R2 = R2 / peak * 0.89
st = np.stack([L2, R2], 1)
with wave.open('/tmp/music/theme.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype('<i2').tobytes())
print('seconds', N / SR, 'peak', np.abs(st).max(), 'rms dB', 20*np.log10(np.sqrt((st**2).mean())))
# seam check: jump at loop point vs typical sample-to-sample change
print('seam jump', np.abs(st[0]-st[-1]).max(), 'typical', np.abs(np.diff(st,axis=0)).mean())
