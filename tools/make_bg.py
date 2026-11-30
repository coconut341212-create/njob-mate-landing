"""구역이 화면보다 좁게 줄어들 때 양옆을 채울 배경 이미지(assets/bg/<구역>.jpg)를 만든다.
PSD 합성 이미지를 작게 줄여 저장하고, 화면에서는 CSS blur 로 흐리게 늘려 쓴다."""
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'bg')
PAGES = [('hero', '히어로'), ('merit1', '장점1_교육축하금'), ('merit2', '장점2_가족지인영업'), ('merit3', '장점3_보험회사비교'),
         ('merit4', '장점4_출퇴근없는활동'), ('calc', '하루맞춤_입금계산기'), ('worry', '시작전걱정'), ('steps', '4단계'),
         ('video', '영상'), ('faq', 'FAQ'), ('closing', '마무리')]
os.makedirs(OUT, exist_ok=True)
for sid, name in PAGES:
    im = Image.open(os.path.join(ROOT, 'build-data', name, 'composite.png')).convert('RGB')
    w = 480
    im = im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)
    im.save(os.path.join(OUT, sid + '.jpg'), quality=72)
print('ok', sorted(os.listdir(OUT)))
