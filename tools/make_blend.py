"""구역과 구역 사이를 자연스럽게 이어 주는 그라데이션 띠(assets/blend/*.png) 생성.
이웃 구역의 가장자리 색을 그대로 가져와서 세로로 서서히 투명해지게 만든다."""
import os
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'blend')
STRIP_H = 140
PAD = 1400
os.makedirs(OUT, exist_ok=True)


def comp(name: str) -> Image.Image:
    return Image.open(os.path.join(ROOT, 'build-data', name, 'composite.png')).convert('RGB')


def edge_row(img: Image.Image, top: bool) -> Image.Image:
    """가장자리 몇 줄을 평균 내고 가로로 부드럽게 만든 1줄짜리 색 띠."""
    h = img.height
    band = img.crop((0, 0, img.width, 6)) if top else img.crop((0, h - 6, img.width, h))
    row = band.resize((band.width, 1), Image.BILINEAR)
    return row.filter(ImageFilter.BoxBlur(40))


def make(row: Image.Image, fade_out: bool, name: str) -> None:
    strip = Image.new('RGBA', (row.width, STRIP_H))
    px = strip.load()
    rp = row.load()
    for y in range(STRIP_H):
        t = y / (STRIP_H - 1)
        a = (1 - t) if fade_out else t
        a = a * a * (3 - 2 * a)          # 부드러운 S 곡선
        for x in range(row.width):
            r, g, b = rp[x, 0]
            px[x, y] = (r, g, b, int(255 * a))
    # 좌우로 넓은 화면에서도 이어지도록 가장자리 색을 양옆으로 길게 늘린다
    wide = Image.new('RGBA', (strip.width + 2 * PAD, STRIP_H))
    wide.paste(strip.crop((0, 0, 1, STRIP_H)).resize((PAD, STRIP_H)), (0, 0))
    wide.paste(strip, (PAD, 0))
    wide.paste(strip.crop((strip.width - 1, 0, strip.width, STRIP_H)).resize((PAD, STRIP_H)), (PAD + strip.width, 0))
    wide.save(os.path.join(OUT, name + '.png'))


def mix(a: Image.Image, b: Image.Image) -> Image.Image:
    """두 가장자리 색의 중간색(이음매 색). 양쪽이 같은 색으로 끝나서 경계선이 사라진다."""
    return Image.blend(a, b, 0.5)


m3, m4, calc = comp('장점3_보험회사비교'), comp('장점4_출퇴근없는활동'), comp('하루맞춤_입금계산기')
seam34 = mix(edge_row(m3, False), edge_row(m4, True))
seam4c = mix(edge_row(m4, False), edge_row(calc, True))
make(seam34, False, 'm3_bot')       # 장점3 아래쪽 → 이음 색으로 서서히
make(seam34, True, 'm4_top')        # 장점4 위쪽 ← 이음 색에서 서서히
make(seam4c, False, 'm4_bot')       # 장점4 아래쪽 → 이음 색
make(seam4c, True, 'calc_top')      # 계산기 위쪽 ← 이음 색
print('ok', sorted(os.listdir(OUT)))
