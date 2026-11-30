# N잡메이트 랜딩페이지

PSD 디자인(`build-data`)에서 만든 정적 사이트입니다. 빌드 도구 없이 `index.html`만으로 동작합니다.

## 구조
- `index.html`, `css/`, `js/`, `assets/`, `fonts/` — 배포되는 사이트
- `google-sheet/` — 신청 정보를 구글 시트로 받는 설정 (`README.md` 참고)
- `tools/` — PSD에서 사이트를 다시 만드는 도구 (배포에는 필요 없음)
- `TODO-확인필요.md` — 공개 전에 대표님·준법·법무 확인이 필요한 항목

## 로컬에서 보기
```bash
node tools/serve.js      # http://localhost:8765
```

## 디자인을 고쳐서 다시 만들기
```bash
cd tools && npm install          # 처음 한 번
node extract.js "<PSD 파일>" ../build-data/<페이지이름>
node generate.js                 # index.html 다시 생성
```

## 배포
GitHub Pages(저장소 루트)로 공개합니다. 신청을 받으려면 `js/config.js`에 구글 시트 주소를 넣어야 합니다.
