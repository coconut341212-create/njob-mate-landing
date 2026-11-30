"""모바일용 배경 이미지를 만든다 (generate.js 가 끝나면 이어서 실행된다).

PC 배경(assets/<구역>/ext_*.png)은 가로 4080px 로 펼쳐 쓰는 2040x1200 짜리 큰 그림이라,
폰에서는 이 그림이 메모리를 크게 먹어 스크롤할 때 깜빡인다. 폰 화면에는 가운데 375px 만 보이므로
그 부분만 잘라 만든 작은 그림(<이름>_m.png)을 폰에서만 쓰도록 index.html 을 <picture> 로 바꾼다.
이미 바뀐 index.html 에 다시 돌려도 결과가 같다."""
import os, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = os.path.join(ROOT, 'index.html')
CSS = os.path.join(ROOT, 'css', 'mobile-bg.css')
MQ = '(max-width:767px)'
CX0, CX1 = 900, 1140          # 원본 그림에서 폰에 보이는 가운데(디자인 x 452~828) + 여유, 원본 픽셀 기준
SCALE = 2                     # 원본 1px = 화면 2px (가로 4080 / 2040)
LEFT0, TOP0 = -1400, -900     # PC 배경의 left/top

html = open(HTML, encoding='utf-8').read()
pat = re.compile(r'(<div class="L image"[^>]*data-b="0,0,(\d+),(\d+)"[^>]*>)<img class="im" src="(assets/[^"]+/(ext_[^"]+\.png))" ([^>]*)></div>')
rules = []


def build(m):
    head, h, src, rest = m.group(1), int(m.group(3)), m.group(4), m.group(6)
    im = Image.open(os.path.join(ROOT, src))
    ny0 = max(0, (-TOP0) // SCALE - 10)                                   # 원본에서 구역 맨 위
    ny1 = min(im.height, (-TOP0 + h) // SCALE + 12)                       # 구역 맨 아래 + 여유
    msrc = src.replace('.png', '_m.png')
    im.crop((CX0, ny0, CX1, ny1)).save(os.path.join(ROOT, msrc), optimize=True)
    left, top = CX0 * SCALE + LEFT0, ny0 * SCALE + TOP0
    rules.append(f'  img.im[src="{src}"]{{left:{left}px!important;top:{top}px!important;width:{(CX1 - CX0) * SCALE}px!important;height:{(ny1 - ny0) * SCALE}px!important}}')
    return f'{head}<picture><source media="{MQ}" srcset="{msrc}"><img class="im" src="{src}" {rest}></picture></div>'


new = pat.sub(build, html)
if rules:
    open(CSS, 'w', encoding='utf-8').write(f'/* 자동 생성: tools/make_mobile_bg.py */\n@media {MQ}{{\n' + '\n'.join(rules) + '\n}\n')
    if 'css/mobile-bg.css' not in new:
        new = new.replace('<link rel="stylesheet" href="css/apply.css">', '<link rel="stylesheet" href="css/apply.css"><link rel="stylesheet" href="css/mobile-bg.css">', 1)
    open(HTML, 'w', encoding='utf-8').write(new)
print('mobile bg:', len(rules), 'files')
