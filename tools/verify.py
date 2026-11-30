"""생성된 index.html 을 PSD 합성 이미지와 구역별로 비교한다 (정적 모드 ?static)."""
import json, subprocess, os
from PIL import Image, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGES = [('hero', '히어로'), ('merit1', '장점1_교육축하금'), ('merit2', '장점2_가족지인영업'), ('merit3', '장점3_보험회사비교'),
         ('merit4', '장점4_출퇴근없는활동'), ('calc', '하루맞춤_입금계산기'), ('worry', '시작전걱정'), ('steps', '4단계'),
         ('video', '영상'), ('faq', 'FAQ'), ('closing', '마무리')]
hs = [json.load(open(f'{ROOT}/build-data/{d}/layers.json'))['height'] for _, d in PAGES]
H = sum(hs)
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
out = f'{ROOT}/tools/_full.png'
subprocess.run([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--window-size=1280,{H}',
                '--virtual-time-budget=15000', f'--screenshot={out}', 'file://' + ROOT + '/index.html?static'],
               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
full = Image.open(out).convert('RGB')
print('full', full.size, 'expected', (1280, H))
os.makedirs(f'{ROOT}/tools/_cmp', exist_ok=True)
y = 0
for (k, d), h in zip(PAGES, hs):
    sec = full.crop((0, y, 1280, y + h))
    y += h
    ref = Image.open(f'{ROOT}/build-data/{d}/composite.png').convert('RGB')
    diff = ImageChops.difference(sec, ref).convert('L')
    dat = list(diff.getdata())
    bad = sum(1 for v in dat if v > 40)
    print(f'{k:8s} mean {sum(dat) / len(dat):6.2f}  px>40: {bad:7d} ({100 * bad / len(dat):.1f}%)')
    side = Image.new('RGB', (2560, h))
    side.paste(ref, (0, 0))
    side.paste(sec, (1280, 0))
    side.save(f'{ROOT}/tools/_cmp/{k}.png')
    diff.point(lambda v: min(255, v * 5)).save(f'{ROOT}/tools/_cmp/{k}_diff.png')
