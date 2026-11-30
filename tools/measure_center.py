"""도형 안 글자가 도형 정중앙에 있는지 화면에서 직접 잰다.
렌더된 스크린샷에서 글자 잉크의 경계 상자를 찾고, 도형 중심과의 차이(dx, dy)를 출력한다."""
import json, os, re, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDER = ['hero', 'merit1', 'merit2', 'merit3', 'merit4', 'calc', 'worry', 'steps', 'video']
CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
TOL = float(sys.argv[1]) if len(sys.argv) > 1 else 2.0


def section_heights() -> dict:
    html = open(f'{ROOT}/index.html', encoding='utf-8').read()
    return {m.group(1): int(m.group(2)) for m in re.finditer(r'<section class="sec" id="(\w+)"[^>]*--h:(\d+)', html)}


def main() -> None:
    hs = section_heights()
    total = sum(hs[k] for k in ORDER) + 200
    out = f'{ROOT}/tools/_measure.png'
    subprocess.run([CH, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--window-size=1280,{total}',
                    '--virtual-time-budget=15000', f'--screenshot={out}', 'file://' + ROOT + '/index.html?static'],
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shot = Image.open(out).convert('RGB')
    fix_path = f'{ROOT}/tools/center_fix.json'
    fixes = json.load(open(fix_path)) if os.path.exists(fix_path) else {}
    y0 = 0
    bad = 0
    for sid in ORDER:
        data = json.load(open(f'{ROOT}/tools/_final/{sid}.json'))
        shapes = [l for l in data['layers'] if l['type'] == 'shape' and not l['name'].endswith('링')
                  and (l['right'] - l['left']) < 1100 and (l['bottom'] - l['top']) < 700]
        for t in data['layers']:
            if t['type'] != 'text' or not t['text']['t'].strip() or t['right'] - t['left'] <= 0:
                continue
            inside = [s for s in shapes if s['left'] <= t['left'] + 3 and s['right'] >= t['right'] - 3
                      and s['top'] <= t['top'] + 3 and s['bottom'] >= t['bottom'] - 3]
            if not inside:
                continue
            sh = min(inside, key=lambda s: (s['right'] - s['left']) * (s['bottom'] - s['top']))
            if sh['bottom'] - sh['top'] > 130:
                continue
            x1, y1, x2, y2 = int(t['left']) - 4, int(t['top']) - 4 + y0, int(t['right']) + 4, int(t['bottom']) + 4 + y0
            crop = shot.crop((max(0, x1), max(0, y1), min(1280, x2), y2))
            bg = shot.getpixel((int(sh['left']) + 8, int(sh['top']) + 8 + y0))
            px = crop.load()
            xs, ys = [], []
            for yy in range(crop.height):
                for xx in range(crop.width):
                    p = px[xx, yy]
                    if sum(abs(p[i] - bg[i]) for i in range(3)) > 120:
                        xs.append(xx)
                        ys.append(yy)
            if not xs:
                continue
            icx = max(0, x1) + (min(xs) + max(xs) + 1) / 2
            icy = max(0, y1) + (min(ys) + max(ys) + 1) / 2 - y0
            scx, scy = (sh['left'] + sh['right']) / 2, (sh['top'] + sh['bottom']) / 2
            dx, dy = icx - scx, icy - scy
            if t['text']['just'] == 'center' and (abs(dx) > 0.4 or abs(dy) > 0.4):
                key = f'{sid}:{t["id"]}'
                fixes[key] = [round(fixes.get(key, [0, 0])[0] - dx, 1), round(fixes.get(key, [0, 0])[1] - dy, 1)]
            if abs(dx) > TOL or abs(dy) > TOL:
                bad += 1
                print(f'{sid:7s} {t["name"][:22]:22s} shape[{sh["left"]:.0f},{sh["top"]:.0f},{sh["right"]:.0f},{sh["bottom"]:.0f}] '
                      f'just={t["text"]["just"]} dx={dx:+.1f} dy={dy:+.1f}')
        y0 += hs[sid]
    print('misaligned:', bad, '| 보정 대상(0.4px 초과):', len(fixes))
    if '--write' in sys.argv:
        json.dump(fixes, open(fix_path, 'w'), ensure_ascii=False, indent=1)
        print('saved', fix_path)


if __name__ == '__main__':
    main()
