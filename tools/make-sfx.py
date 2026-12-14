# Composed for PenGame Publishing, LLC: original sound effects for Queen of the Seas, generated entirely by
# this script (no samples or outside recordings). Run: python3 tools/make-sfx.py, then copy /tmp/sfx/out/*.mp3 to sfx/.
# Original sound effects for Queen of the Seas, synthesized from scratch (no samples).
import numpy as np, wave, subprocess, os
SR = 44100
rng = np.random.default_rng(7)
def T(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def lp(x, k): return np.convolve(x, np.ones(k) / k, 'same') if k > 1 else x
def hp(x, k): return x - lp(x, k)
def ramp(t, a): return np.minimum(1, t / a)
def pluck(m, d=1.2, bright=1.0, decay=3.0):
    t = T(d); f = hz(m); s = np.zeros_like(t)
    for h, a in ((1, 1), (2, .5*bright), (3, .25*bright), (4, .12*bright)):
        s += a * np.sin(2*np.pi*f*h*t) * np.exp(-t*(decay + 1.2*h))
    return s * ramp(t, .003)
def bell(m, d=1.5, decay=2.5):
    t = T(d); f = hz(m)
    s = (np.sin(2*np.pi*f*t)*np.exp(-t*decay) + .4*np.sin(2*np.pi*f*2.76*t)*np.exp(-t*decay*2.2)
         + .2*np.sin(2*np.pi*f*5.4*t)*np.exp(-t*decay*4))
    return s * ramp(t, .002)
def mix(length, parts):
    out = np.zeros(int(length * SR))
    for start, sig, g in parts:
        i = int(start * SR); n = min(len(sig), len(out) - i)
        if n > 0: out[i:i+n] += sig[:n] * g
    return out
def room(x, amt=0.18, d=0.9):
    ir = rng.normal(0, 1, int(d*SR)) * np.exp(-T(d)*5); ir = lp(ir, 4); ir /= np.sqrt((ir**2).sum())
    y = np.convolve(x, ir)[:len(x) + int(d*SR*0.6)]
    x2 = np.concatenate([x, np.zeros(len(y) - len(x))])
    return x2 + amt * y
def fade_out(x, d=0.02):
    n = int(d*SR); x = x.copy(); x[-n:] *= np.linspace(1, 0, n); return x

S = {}
# pop: a gem clears: bubbly "bloop" with an upward pitch flick
t = T(0.42); f = 520 + 900*(1 - np.exp(-t*40))
S['pop'] = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*14) * ramp(t, .002) + .3*pluck(86, .42, .5, 9)
# crunch: shell / coral crack: short filtered noise bursts
t = T(0.18); n = rng.normal(0, 1, len(t))
grains = sum(np.exp(-np.maximum(0, t - o)*90) * (t >= o) for o in (0, .018, .041, .07))
S['crunch'] = hp(lp(n, 3), 30) * grains * np.exp(-t*12)
# swap: two gems slide: soft "fwip" up a fifth
t = T(0.26); f = 330 * 2 ** (7/12 * np.minimum(1, t/0.12))
S['swap'] = (np.sin(2*np.pi*np.cumsum(f)/SR) * .7 + hp(lp(rng.normal(0, 1, len(t)), 6), 80)*.35) * np.sin(np.pi*np.minimum(1, t/0.26)) ** 1.5
# whoosh: power-up launch: rising band of water noise
t = T(0.7); n = rng.normal(0, 1, len(t))
lo, hi = lp(n, 40), lp(n, 6)
mixf = np.minimum(1, t/0.5)
S['whoosh'] = ((1-mixf)*lo*3 + mixf*hp(hi, 40)*1.4) * np.sin(np.pi*t/t[-1]) ** 1.3
# thump: depth bomb / big blast: deep underwater boom plus bubbles
t = T(1.15); f = 38 + 110*np.exp(-t*18)
boom = np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-t*4.2) * ramp(t, .004)
rumble = lp(rng.normal(0, 1, len(t)), 90) * np.exp(-t*3) * 6
bub = sum(np.sin(2*np.pi*np.cumsum(np.full(len(t), b))/SR) * np.exp(-np.maximum(0, t-o)*25) * (t >= o) for b, o in ((700, .15), (950, .27), (620, .4), (1150, .55)))
S['thump'] = np.tanh(1.6*boom) + rumble*.5 + bub*.08
# chime: combo note (pitched up per cascade): a clean bell on A5
S['chime'] = bell(81, 0.45, 6) + .25*pluck(93, .45, .3, 9)
# tap: UI button: tiny wooden-pearl click
t = T(0.08); S['tap'] = (np.sin(2*np.pi*1800*t)*.6 + np.sin(2*np.pi*2950*t)*.3) * np.exp(-t*90) * ramp(t, .0008)
# nope: move not allowed: soft low double "bonk"
t = T(0.18)
def bonk(f, d): tt = T(d); return np.sin(2*np.pi*f*tt)*np.exp(-tt*28)*ramp(tt, .002) + .3*np.sin(2*np.pi*f*2.01*tt)*np.exp(-tt*45)
S['nope'] = mix(0.18, [(0, bonk(220, .09), 1), (0.07, bonk(185, .11), 1)])
# win: expedition complete: rising D-major harp run into a bell chord
run = [62, 66, 69, 74, 78, 81, 86]
parts = [(i*0.075, pluck(m, 1.3, 1, 3), 0.7) for i, m in enumerate(run)]
parts += [(0.6, bell(m, 1.8, 1.6), .45) for m in (74, 78, 81, 86)]
S['win'] = mix(2.4, parts)
# lose: out of moves: gentle falling minor line, no harshness
parts = [(i*0.32, pluck(m, 1.4, .7, 2.2), .8) for i, m in enumerate((69, 65, 62, 57))]
parts += [(1.3, bell(50, 0.8, 3), .35)]
S['lose'] = mix(2.1, parts)
# chest: lid creak, thunk, then a sparkle glissando and bell
t = T(0.5); creak = np.sin(2*np.pi*np.cumsum(180 + 60*np.sin(2*np.pi*7*t) + 40*t)/SR) * (0.5 + 0.5*np.sign(np.sin(2*np.pi*31*t))) * np.sin(np.pi*t/t[-1])
thunk = bonk(120, .2)
spark = [(0.55 + i*0.045, bell(m, 0.7, 5), .35) for i, m in enumerate((86, 88, 90, 93, 95, 98, 100))]
S['chest'] = mix(1.95, [(0, lp(creak, 3), .35), (0.45, thunk, .9)] + spark + [(0.9, bell(86, 1.0, 2.5), .5)])

# loudness targets: match the old set (mean dB, peak dB)
TARGET = {'chest': (-24.4, -2.1), 'chime': (-23.6, -6.0), 'crunch': (-17.9, -1.6), 'lose': (-17.6, -4.7),
          'nope': (-13.6, -1.3), 'pop': (-17.2, -1.6), 'swap': (-16.4, -1.7), 'tap': (-17.7, -1.3),
          'thump': (-16.3, -2.8), 'whoosh': (-18.7, -1.4), 'win': (-16.8, -2.1)}
os.makedirs('/tmp/sfx/out', exist_ok=True)
for name, x in S.items():
    if name in ('win', 'lose', 'chest', 'thump'): x = room(x, 0.15)
    x = fade_out(x - x.mean()); x[:44] *= np.linspace(0, 1, 44)   # 1 ms fade-in: no clicks
    mean_t, peak_t = TARGET[name]
    x = x * 10 ** ((mean_t - 10 * np.log10((x**2).mean())) / 20)    # match the old sound's average loudness
    limit = 10 ** (peak_t / 20)
    if np.abs(x).max() > limit:                                      # tame any peak above the old one
        x = np.where(np.abs(x) > limit * 0.8, np.sign(x) * (limit * 0.8 + limit * 0.2 * np.tanh((np.abs(x) - limit * 0.8) / (limit * 0.2))), x)
    wav = f'/tmp/sfx/out/{name}.wav'
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1)*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '64k', f'/tmp/sfx/out/{name}.mp3'], check=True)
    print(f'{name:7s} {len(x)/SR:5.2f}s mean {10*np.log10((x**2).mean()):6.1f} dB (old {mean_t})  peak {20*np.log10(np.abs(x).max()):5.1f}')
