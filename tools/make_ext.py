"""풀페이지용: 배경 이미지를 좌우(필요하면 위아래)로 거울처럼 이어 붙여 넓은 이미지(ext_*.png)를 만든다.
tools/_final/ext.json (generate.js 가 만든 목록)을 읽는다. 이미지는 배경용이라 절반 해상도로 저장한다."""
import json
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCALE = 0.5


def reflect_pad(img: Image.Image, left: int, right: int, top: int, bottom: int) -> Image.Image:
    """가장자리에서 거울처럼 반사해 계속 이어 붙인다(이음매가 생기지 않는다)."""
    w, h = img.size
    out = Image.new('RGBA', (w + left + right, h + top + bottom))
    nx0, nx1 = -(-left // w), -(-right // w)
    ny0, ny1 = -(-top // h), -(-bottom // h)
    for ty in range(-ny0, ny1 + 1):
        tile_y = img if ty % 2 == 0 else img.transpose(Image.FLIP_TOP_BOTTOM)
        for tx in range(-nx0, nx1 + 1):
            tile = tile_y if tx % 2 == 0 else tile_y.transpose(Image.FLIP_LEFT_RIGHT)
            out.paste(tile, (left + tx * w, top + ty * h))
    return out


def main() -> None:
    items = json.load(open(os.path.join(ROOT, 'tools', '_final', 'ext.json')))
    for it in items:
        im = Image.open(os.path.join(ROOT, it['src'])).convert('RGBA')
        w, h = max(1, round(it['w'] * SCALE)), max(1, round(it['h'] * SCALE))
        im = im.resize((w, h), Image.LANCZOS)
        ex, et, eb = (round(it[k] * SCALE) for k in ('ex', 'eyT', 'eyB'))
        out = reflect_pad(im, ex, ex, et, eb)
        out.save(os.path.join(ROOT, it['dst']), optimize=True)
        print(it['dst'], out.size)


if __name__ == '__main__':
    main()
