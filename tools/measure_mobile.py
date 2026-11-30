"""모바일 배치에서 가운데 정렬 글자 묶음이 화면 가운데에 있는지 잰다.
헤드리스 크롬은 창 폭이 최소 500px 이라 375px 디자인을 4/3 배로 키워 찍고, 그 비율로 계산한다.
오차는 tools/mobile_fix.json 에 누적 저장되고, generate.js 가 다음 생성 때 반영한다(--write)."""
import json, os, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDER = ['hero', 'merit1', 'merit2', 'merit3', 'merit4', 'calc', 'worry', 'steps', 'video', 'faq', 'closing']
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
WIN = 500
K = WIN / 375
TOL = 0.6


def main() -> None:
    meta = {s: json.load(open(f'{ROOT}/tools/_final/mobile_{s}.json')) for s in ORDER}
    total = int(sum(meta[s]['h'] for s in ORDER) * K) + 400
    out = f'{ROOT}/tools/_mob500.png'
    subprocess.run([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--window-size={WIN},{total}',
                    '--virtual-time-budget=15000', f'--screenshot={out}', 'file://' + ROOT + '/index.html?static'],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shot = Image.open(out).convert('RGB')
    fix_path = f'{ROOT}/tools/mobile_fix.json'
    fixes = json.load(open(fix_path)) if os.path.exists(fix_path) else {}
    y0 = 0.0
    bad = 0
    for s in ORDER:
        for b in meta[s]['list']:
            if b['anchor'] != 'center' or not b['text']:
                continue
            x1, y1 = int((b['X'] - 6) * K), int((y0 + b['Y'] - 4) * K)
            x2, y2 = int((b['X'] + b['w'] + 6) * K), int((y0 + b['Y'] + b['h'] + 4) * K)
            crop = shot.crop((max(0, x1), max(0, y1), min(WIN, x2), y2))
            px = crop.load()
            edge = [px[x, 0] for x in range(crop.width)] + [px[x, crop.height - 1] for x in range(crop.width)]
            bg = tuple(sorted(c[i] for c in edge)[len(edge) // 2] for i in range(3))
            xs = [x for y in range(crop.height) for x in range(crop.width) if sum(abs(px[x, y][i] - bg[i]) for i in range(3)) > 150]
            if not xs:
                continue
            cx = max(0, x1) + (min(xs) + max(xs) + 1) / 2
            dx = (WIN / 2 - cx) / K                                   # 디자인 px 기준 오차(+ 면 오른쪽으로 옮겨야 함)
            if abs(dx) > TOL:
                bad += 1
                key = f'{s}:{b["ids"][0]}'
                if abs(dx) <= 3:                                          # 작은 오차만 자동 보정
                    fixes[key] = round(fixes.get(key, 0) + dx, 1)
                    print(f'{s:8s} ids={b["ids"]} dx={dx:+.1f} (보정)')
                else:                                                     # 큰 오차는 측정이 배경 그라데이션 등에 속았을 수 있어 눈으로 확인
                    print(f'{s:8s} ids={b["ids"]} dx={dx:+.1f} (눈으로 확인 필요)')
        y0 += meta[s]['h']
    print('misaligned:', bad)
    if '--write' in sys.argv:
        json.dump(fixes, open(fix_path, 'w'), ensure_ascii=False, indent=1)
        print('saved', fix_path)


if __name__ == '__main__':
    main()
