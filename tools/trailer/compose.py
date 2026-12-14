# Assemble the trailer: title card, captured scenes with captions, end card; brief dips to dark between scenes.
import subprocess, os, glob, sys
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
exec(open('/tmp/art/make.py').read().split('def banner(')[0])     # fonts, gold_text, text helpers
W, H, FPS = 1920, 1080, 30
F = '/tmp/trailer/frames'
banner = Image.open('/tmp/art/sq-banner-16x9.png').convert('RGB')
keyart = Image.open('/tmp/art/keyart-raw.png').convert('RGB')
title = Image.open('/tmp/art/sq-title.png')

def caption(img, text, a):
    if a <= 0: return img
    over = img.copy(); d = ImageDraw.Draw(over, 'RGBA')
    f = font(58); tw = d.textlength(text, font=f)
    x, y = 90, H - 170
    d.rounded_rectangle((x - 30, y - 22, x + tw + 34, y + 84), radius=18, fill=(2, 22, 34, 190))
    d.rectangle((x - 30, y - 22, x - 22, y + 84), fill=(240, 200, 110, 255))
    gold_text(over, (x, y + 31), text, f, anchor='lm', shadow=4)
    return Image.blend(img, over, a)

def scene_frames(name):
    return sorted(glob.glob(f'{F}/{name}/f*.jpg'))

SCENES = [  # (kind, source, caption)
    ('title', 105, None),
    ('cap', 's2', 'Match-3 that pops into your room'),
    ('cap', 's3', 'Reach out and grab the gems'),
    ('cap', 's4', 'Dive with Dr. Janice Miller'),
    ('cap', ['s5a', 's5b'], '302 expeditions · 21 ocean habitats'),
    ('still', 150, 'Relaxing, family-friendly, no ads'),
    ('end', 201, None),
]
def end_card(k, n):
    bg = ImageEnhance.Brightness(keyart.filter(ImageFilter.GaussianBlur(14))).enhance(0.45).copy()
    t = title.copy(); t.thumbnail((1300, 400), Image.LANCZOS)
    bg.paste(t, ((W - t.width)//2, 300), t)
    text(bg, (W//2, 300 + t.height + 90), 'FREE ON SIDEQUEST', font(64), (255, 226, 140))
    text(bg, (W//2, 300 + t.height + 175), 'Meta Quest  •  Hand tracking  •  Mixed reality & VR', nunito(40, 800))
    text(bg, (W//2, H - 90), 'PenGame Publishing', font(34, 700), (200, 225, 230))
    return bg
END = None
def frames():
    global END
    for kind, src, cap in SCENES:
        if kind == 'title':
            for i in range(src):
                z = 1 + 0.06 * i / src; cw, ch = int(W / z), int(H / z)
                im = banner.crop(((W - cw)//2, (H - ch)//2, (W - cw)//2 + cw, (H - ch)//2 + ch)).resize((W, H), Image.BICUBIC)
                yield im, i, src
        elif kind == 'still':
            for i in range(src):
                z = 1.0 + 0.08 * i / src; cw, ch = int(W / z), int(H / z); ox = int((W - cw) * 0.45); oy = int((H - ch) * 0.6)
                im = keyart.crop((ox, oy, ox + cw, oy + ch)).resize((W, H), Image.BICUBIC)
                a = min(1, max(0, (i - 12) / 12), max(0, (src - 10 - i) / 12))
                yield caption(im, cap, a), i, src
        elif kind == 'end':
            END = END or end_card(0, src)
            for i in range(src): yield END, i, src
        else:
            files = sum((scene_frames(s) for s in (src if isinstance(src, list) else [src])), [])
            n = len(files)
            for i, f in enumerate(files):
                im = Image.open(f).convert('RGB')
                if im.size != (W, H): im = im.resize((W, H))
                a = min(1, max(0, (i - 12) / 12), max(0, (n - 10 - i) / 12))
                yield caption(im, cap, a), i, n

out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/trailer/video.mp4'
tmp = out[:-4] + '.part.mp4'
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', tmp], stdin=subprocess.PIPE)
count = 0
for im, i, n in frames():
    dip = min(1, i / 6, (n - 1 - i) / 6)           # quick dip to dark at each cut
    if count == 0 or i < 6 or i > n - 7: im = ImageEnhance.Brightness(im).enhance(max(0, dip))
    p.stdin.write(im.tobytes()); count += 1
p.stdin.close(); p.wait()
if p.returncode == 0: os.replace(tmp, out)
print('frames', count, 'seconds', round(count / FPS, 2), 'ok', p.returncode == 0)
