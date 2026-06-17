# 공사일보 · 사진대지

건설 현장 일일 보고서 + 사진대지 통합 웹앱. 무재해 전광판, "어제처럼" 복제 작성,
사진대지 인쇄·PDF 저장을 지원합니다.

- **일보 데이터**는 브라우저 `localStorage`에 저장됩니다.
- **사진**은 용량이 크므로 `IndexedDB`에 저장됩니다.
- 데이터는 사용하는 **브라우저/기기 안에만** 남습니다. (서버 없음)

---

## 로컬에서 실행

Node.js 18 이상 필요.

```bash
npm install
npm run dev
```

표시되는 주소(예: http://localhost:5173)를 브라우저에서 엽니다.

빌드 결과 확인:

```bash
npm run build
npm run preview
```

---

## GitHub 올리기

```bash
git init
git add .
git commit -m "공사일보 앱 초기 버전"
git branch -M main
git remote add origin https://github.com/<본인계정>/site-diary.git
git push -u origin main
```

> GitHub에서 먼저 빈 저장소(site-diary)를 하나 만들고, 위의 `<본인계정>` 부분을 자기 것으로 바꾸세요.

---

## Vercel 배포

1. https://vercel.com 에 GitHub 계정으로 로그인
2. **Add New → Project** → 방금 올린 `site-diary` 저장소 선택
3. 설정은 건드릴 필요 없음 — Vercel이 Vite를 자동 인식합니다
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. **Deploy** 클릭

잠시 후 `https://site-diary-xxxx.vercel.app` 주소가 생깁니다. 폰에서 그 주소를 열고
"홈 화면에 추가"하면 앱처럼 쓸 수 있습니다.

이후 `git push` 할 때마다 Vercel이 자동으로 다시 배포합니다.

---

## 폴더 구조

```
site-diary/
├── index.html
├── package.json
├── vite.config.js
├── .gitignore
├── README.md
└── src/
    ├── main.jsx      앱 진입점
    ├── App.jsx       앱 본체 (일보 · 사진대지 · 전광판)
    ├── storage.js    저장소 (localStorage + IndexedDB)
    └── index.css     기본 스타일
```
